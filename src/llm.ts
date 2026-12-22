/** OpenAI-compatible async chat client, JSON extractor, and health warmup helper. */

import { setTimeout as sleep } from 'node:timers/promises'

import { ConfigurationError, ProviderError, ProviderTimeoutError, TokenExhaustionError, isAbort, isTimeout } from './errors.ts'
import { type Fetch, RETRYABLE_STATUS_CODES, idleTimeout, isRecord, readEvents, readJson, send } from './http.ts'

export const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
export const DEFAULT_CHAT_TIMEOUT_MS = 120_000
export const DEFAULT_STREAM_TIMEOUT_MS = 240_000
export const DEFAULT_IDLE_TIMEOUT_MS = 60_000
export const DEFAULT_HEALTH_TIMEOUT_MS = 240_000
export const DEFAULT_MAX_ATTEMPTS = 6
export const DEFAULT_MAX_CONCURRENT = 16

export interface UsageSummary {
  requests: number
  failures: number
  promptTokens: number
  completionTokens: number
  cachedTokens: number
}

/** Tracks request counts, failures, and token usage across OpenAI-compatible completions. */
export class UsageTracker {
  requests = 0
  failures = 0
  promptTokens = 0
  completionTokens = 0
  cachedTokens = 0

  record(usage: unknown): void {
    this.requests++
    if (!isRecord(usage)) return
    if (typeof usage.prompt_tokens === 'number' && Number.isFinite(usage.prompt_tokens)) {
      this.promptTokens += usage.prompt_tokens
    }
    if (typeof usage.completion_tokens === 'number' && Number.isFinite(usage.completion_tokens)) {
      this.completionTokens += usage.completion_tokens
    }
    const details = usage.prompt_tokens_details
    if (isRecord(details) && typeof details.cached_tokens === 'number' && Number.isFinite(details.cached_tokens)) {
      this.cachedTokens += details.cached_tokens
    }
  }

  summary(): UsageSummary {
    return {
      requests: this.requests,
      failures: this.failures,
      promptTokens: this.promptTokens,
      completionTokens: this.completionTokens,
      cachedTokens: this.cachedTokens,
    }
  }
}

class Semaphore {
  readonly #limit: number
  #active = 0
  readonly #queue: (() => void)[] = []

  constructor(limit: number) {
    this.#limit = Math.max(1, limit)
  }

  async run<T>(signal: AbortSignal | undefined, task: () => Promise<T>): Promise<T> {
    if (signal?.aborted) throw new DOMException('request aborted', 'AbortError')
    if (this.#active >= this.#limit) {
      await new Promise<void>((resolve, reject) => {
        const grant = () => {
          signal?.removeEventListener('abort', onAbort)
          resolve()
        }
        const onAbort = () => {
          const index = this.#queue.indexOf(grant)
          if (index !== -1) this.#queue.splice(index, 1)
          reject(new DOMException('request aborted', 'AbortError'))
        }
        this.#queue.push(grant)
        signal?.addEventListener('abort', onAbort, { once: true })
      })
    }
    this.#active++
    try {
      return await task()
    } finally {
      this.#active--
      this.#queue.shift()?.()
    }
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatCallOptions {
  temperature?: number | undefined
  maxTokens?: number | undefined
  responseFormat?: Record<string, unknown> | undefined
  extraBody?: Record<string, unknown> | undefined
  signal?: AbortSignal | undefined
}

export interface StreamCallOptions extends ChatCallOptions {
  onToken?: ((chunk: string) => void) | undefined
}

export interface ModelClient {
  readonly model: string
  chat(messages: readonly ChatMessage[], options?: ChatCallOptions): Promise<string>
  chatJson(messages: readonly ChatMessage[], options?: ChatCallOptions): Promise<unknown>
  chatStream?(messages: readonly ChatMessage[], options?: StreamCallOptions): Promise<string>
}

/** Parse JSON from an LLM completion, stripping optional markdown code fences or surrounding prose. */
export function extractJson(content: string): unknown {
  if (!content || typeof content !== 'string') {
    throw new ValueParseError('Empty response content')
  }
  let text = content.trim()
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  }
  try {
    return JSON.parse(text)
  } catch {
    // Fall through to scanning for an embedded object or array.
  }
  for (const [open, close] of [
    ['{', '}'],
    ['[', ']'],
  ] as const) {
    for (let start = text.indexOf(open); start !== -1; start = text.indexOf(open, start + 1)) {
      const end = findMatchingClose(text, start, open, close)
      if (end === -1) continue
      try {
        return JSON.parse(text.slice(start, end + 1))
      } catch {
        continue
      }
    }
  }
  throw new ValueParseError('Could not parse JSON from completion')
}

function findMatchingClose(text: string, start: number, open: string, close: string): number {
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]!
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === open) depth++
    else if (ch === close && --depth === 0) return i
  }
  return -1
}

class ValueParseError extends Error {
  override name = 'ValueParseError'
}

/** Lightweight GET /health ping to warm up a scale-to-zero OpenAI-compatible Memory Model server. */
export async function pingHealth(
  baseUrl: string,
  {
    apiKey,
    fetch: fetchImpl = fetch,
    timeoutMs = DEFAULT_HEALTH_TIMEOUT_MS,
    signal,
  }: { apiKey?: string | undefined; fetch?: Fetch; timeoutMs?: number; signal?: AbortSignal | undefined } = {},
): Promise<boolean> {
  const trimmed = baseUrl.replace(/\/+$/, '')
  if (!trimmed) return false
  const healthUrl = `${trimmed.endsWith('/v1') ? trimmed.slice(0, -3) : trimmed}/health`
  try {
    const response = await send(
      fetchImpl,
      healthUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'HomeoRemedica-HomeoLM/1.0',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
      },
      { label: 'Memory health', timeoutMs, signal },
    )
    return response.status >= 200 && response.status < 300
  } catch {
    return false
  }
}

/** OpenAI-compatible chat client for OpenRouter and Cloud Run vLLM endpoints. */
export class OpenAIChatClient implements ModelClient {
  readonly model: string
  readonly usage = new UsageTracker()
  readonly #url: string
  readonly #label: string
  readonly #headers: Record<string, string>
  readonly #fetch: Fetch
  readonly #timeoutMs: number
  readonly #streamTimeoutMs: number
  readonly #idleTimeoutMs: number
  readonly #maxAttempts: number
  readonly #semaphore: Semaphore
  readonly #defaultExtraBody: Record<string, unknown>

  constructor({
    baseUrl,
    model,
    apiKey,
    requireApiKey = false,
    apiKeyEnvName = 'OPENROUTER_API_KEY',
    label = 'LLM',
    fetch: fetchImpl = fetch,
    timeoutMs = DEFAULT_CHAT_TIMEOUT_MS,
    streamTimeoutMs = DEFAULT_STREAM_TIMEOUT_MS,
    idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    maxConcurrent = DEFAULT_MAX_CONCURRENT,
    defaultExtraBody = {},
  }: {
    baseUrl: string
    model: string
    apiKey?: string | undefined
    requireApiKey?: boolean
    apiKeyEnvName?: string
    label?: string
    fetch?: Fetch
    timeoutMs?: number
    streamTimeoutMs?: number
    idleTimeoutMs?: number
    maxAttempts?: number
    maxConcurrent?: number
    defaultExtraBody?: Record<string, unknown>
  }) {
    if (!baseUrl.trim()) {
      throw new ConfigurationError(`${label} base URL is required`)
    }
    if (requireApiKey && !apiKey) {
      throw new ConfigurationError(`an API key is required; set ${apiKeyEnvName} in the environment or .env`)
    }
    this.model = model
    this.#url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`
    this.#label = label
    this.#headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'HomeoRemedica-HomeoLM/1.0',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    }
    this.#fetch = fetchImpl
    this.#timeoutMs = timeoutMs
    this.#streamTimeoutMs = streamTimeoutMs
    this.#idleTimeoutMs = idleTimeoutMs
    this.#maxAttempts = Math.max(1, maxAttempts)
    this.#semaphore = new Semaphore(maxConcurrent)
    this.#defaultExtraBody = defaultExtraBody
  }

  #buildPayload(messages: readonly ChatMessage[], options: ChatCallOptions): Record<string, unknown> {
    return {
      model: this.model,
      messages,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 2_048,
      ...(options.responseFormat ? { response_format: options.responseFormat } : {}),
      ...this.#defaultExtraBody,
      ...(options.extraBody ?? {}),
    }
  }

  async chat(messages: readonly ChatMessage[], options: ChatCallOptions = {}): Promise<string> {
    const body = JSON.stringify(this.#buildPayload(messages, options))
    const signal = options.signal
    return this.#semaphore.run(signal, async () => {
      let lastError: unknown
      for (let attempt = 0; attempt < this.#maxAttempts; attempt++) {
        if (signal?.aborted) throw new DOMException(`${this.#label} request aborted`, 'AbortError')
        try {
          const response = await send(
            this.#fetch,
            this.#url,
            { method: 'POST', headers: this.#headers, body },
            { label: this.#label, timeoutMs: this.#timeoutMs, signal },
          )
          if (response.status >= 400) {
            const retryable = RETRYABLE_STATUS_CODES.has(response.status)
            const error =
              response.status === 408 || response.status === 504
                ? new ProviderTimeoutError(`${this.#label} request timed out`)
                : new ProviderError(`${this.#label} request failed with status ${response.status}`, { retryable })
            if (!retryable || attempt + 1 >= this.#maxAttempts) {
              this.usage.failures++
              throw error
            }
            lastError = error
          } else {
            const data = await readJson(response, this.#label)
            this.usage.record(isRecord(data) ? data.usage : undefined)
            const choices = isRecord(data) && Array.isArray(data.choices) ? data.choices : null
            if (!choices || !choices.length) {
              throw new ProviderError(`${this.#label} returned an empty response`)
            }
            const first = choices[0]
            const message = isRecord(first) && isRecord(first.message) ? first.message : null
            const content = message?.content
            if (typeof content !== 'string') {
              throw new ProviderError(`${this.#label} returned an unexpected response`)
            }
            return content
          }
        } catch (error) {
          if (signal?.aborted || isAbort(error)) throw new DOMException(`${this.#label} request aborted`, 'AbortError')
          lastError = error
          const retryable =
            error instanceof ProviderTimeoutError || (error instanceof ProviderError && error.retryable) || isTimeout(error)
          if (!retryable || attempt + 1 >= this.#maxAttempts) {
            this.usage.failures++
            throw error
          }
        }
        await backoffSleep(attempt, signal)
      }
      this.usage.failures++
      throw lastError instanceof Error ? lastError : new ProviderError(`${this.#label} request failed`)
    })
  }

  async chatStream(messages: readonly ChatMessage[], options: StreamCallOptions = {}): Promise<string> {
    const payload = {
      ...this.#buildPayload(messages, options),
      stream: true,
      stream_options: { include_usage: true },
    }
    const body = JSON.stringify(payload)
    const signal = options.signal
    return this.#semaphore.run(signal, async () => {
      let lastError: unknown
      for (let attempt = 0; attempt < this.#maxAttempts; attempt++) {
        if (signal?.aborted) throw new DOMException(`${this.#label} request aborted`, 'AbortError')
        let emitted = false
        const idle = idleTimeout(this.#idleTimeoutMs)
        const combined = signal ? AbortSignal.any([signal, idle.signal]) : idle.signal
        try {
          const response = await send(
            this.#fetch,
            this.#url,
            {
              method: 'POST',
              headers: { ...this.#headers, Accept: 'text/event-stream' },
              body,
            },
            { label: this.#label, timeoutMs: this.#streamTimeoutMs, signal: combined },
          )
          if (response.status >= 400) {
            const retryable = RETRYABLE_STATUS_CODES.has(response.status)
            const error =
              response.status === 408 || response.status === 504
                ? new ProviderTimeoutError(`${this.#label} request timed out`)
                : new ProviderError(`${this.#label} request failed with status ${response.status}`, { retryable })
            if (!retryable || attempt + 1 >= this.#maxAttempts) {
              this.usage.failures++
              throw error
            }
            lastError = error
          } else {
            const contentType = (response.headers.get('Content-Type') ?? '').toLowerCase()
            if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
              const data = await readJson(response, this.#label)
              this.usage.record(isRecord(data) ? data.usage : undefined)
              const choices = isRecord(data) && Array.isArray(data.choices) ? data.choices : null
              const first = choices?.[0]
              const text = isRecord(first) && isRecord(first.message) && typeof first.message.content === 'string'
                ? first.message.content
                : ''
              if (!text.trim()) throw new ProviderError(`${this.#label} returned an empty response`)
              options.onToken?.(text)
              return text
            }

            let content = ''
            let usage: unknown
            for await (const event of readEvents(response, this.#label, { onData: idle.touch })) {
              if (isRecord(event) && event.error !== undefined) {
                throw new ProviderError(`${this.#label} stream failed`)
              }
              if (isRecord(event) && isRecord(event.usage)) {
                usage = event.usage
              }
              const choices = isRecord(event) ? event.choices : undefined
              if (!Array.isArray(choices)) {
                throw new ProviderError(`${this.#label} returned an unexpected stream event`)
              }
              if (!choices.length) continue
              const choice = choices[0]
              if (!isRecord(choice)) {
                throw new ProviderError(`${this.#label} returned an unexpected stream event`)
              }
              const delta = isRecord(choice.delta) ? choice.delta.content : undefined
              if (typeof delta === 'string' && delta) {
                emitted = true
                content += delta
                options.onToken?.(delta)
              }
              if (choice.finish_reason === 'length') {
                throw new TokenExhaustionError()
              }
            }
            if (!content.trim()) throw new ProviderError(`${this.#label} returned an empty response`)
            this.usage.record(usage)
            return content
          }
        } catch (error) {
          if (signal?.aborted || isAbort(error)) throw new DOMException(`${this.#label} request aborted`, 'AbortError')
          if (error instanceof TokenExhaustionError || emitted) {
            this.usage.failures++
            throw error
          }
          lastError = error
          const retryable =
            error instanceof ProviderTimeoutError || (error instanceof ProviderError && error.retryable) || isTimeout(error)
          if (!retryable || attempt + 1 >= this.#maxAttempts) {
            this.usage.failures++
            throw error
          }
        } finally {
          idle.clear()
        }
        await backoffSleep(attempt, signal)
      }
      this.usage.failures++
      throw lastError instanceof Error ? lastError : new ProviderError(`${this.#label} request failed`)
    })
  }

  async chatJson(messages: readonly ChatMessage[], options: ChatCallOptions = {}): Promise<unknown> {
    const text = await this.chat(messages, options)
    try {
      return extractJson(text)
    } catch (error) {
      if (!(error instanceof ValueParseError)) throw error
      const repairMessages: ChatMessage[] = [
        ...messages,
        { role: 'assistant', content: text },
        {
          role: 'user',
          content: 'Return ONLY valid JSON matching the requested schema, with no extra prose.',
        },
      ]
      const repaired = await this.chat(repairMessages, {
        ...options,
        temperature: 0,
      })
      try {
        return extractJson(repaired)
      } catch {
        throw new ProviderError(`${this.#label} returned invalid JSON`)
      }
    }
  }
}

async function backoffSleep(attempt: number, signal?: AbortSignal): Promise<void> {
  const waitMs = Math.min(30_000, 1_000 * 1.8 ** attempt + Math.random() * 400)
  try {
    await sleep(waitMs, undefined, { signal })
  } catch {
    throw new DOMException('request aborted', 'AbortError')
  }
}
