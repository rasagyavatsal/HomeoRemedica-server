/** JSON over fetch with a timeout, raising errors that never include provider responses. */

import { ProviderError, ProviderTimeoutError, isAbort, isTimeout } from './errors.ts'

export type Fetch = typeof fetch

/** Statuses of a busy or failing provider, asked again a little later up to MAX_ATTEMPTS times in all. */
export const RETRYABLE_STATUS_CODES = new Set([408, 409, 429, 500, 502, 503, 504])
export const MAX_ATTEMPTS = 3
/** The wait before the second attempt, doubled before each one after it. */
export const INITIAL_BACKOFF_MS = 1_000

export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export async function send(
  fetchImpl: Fetch,
  url: string,
  init: RequestInit,
  { label, timeoutMs, signal }: { label: string; timeoutMs: number; signal?: AbortSignal | undefined },
): Promise<Response> {
  const timeout = AbortSignal.timeout(timeoutMs)
  try {
    return await fetchImpl(url, { ...init, signal: signal ? AbortSignal.any([timeout, signal]) : timeout })
  } catch (error) {
    if (isTimeout(error)) throw new ProviderTimeoutError(`${label} request timed out`, { cause: error })
    if (isAbort(error) || signal?.aborted) throw new DOMException(`${label} request aborted`, 'AbortError')
    throw new ProviderError(`${label} request failed`, { cause: error })
  }
}

export async function readJson(response: Response, label: string): Promise<unknown> {
  try {
    return await response.json()
  } catch (error) {
    if (isTimeout(error)) throw new ProviderTimeoutError(`${label} request timed out`, { cause: error })
    if (isAbort(error)) throw new DOMException(`${label} request aborted`, 'AbortError')
    throw new ProviderError(`${label} returned an invalid JSON response`, { cause: error })
  }
}

/** A signal that aborts as a timeout once `ms` pass without a call to `touch`; `clear` stops it. */
export function idleTimeout(ms: number): { signal: AbortSignal; touch: () => void; clear: () => void } {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const touch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(new DOMException('no data in time', 'TimeoutError')), ms)
  }
  touch()
  return { signal: controller.signal, touch, clear: () => clearTimeout(timer) }
}

/**
 * Yield each JSON `data:` payload of a server-sent event stream until `[DONE]`. `onData` hears of
 * every chunk that arrives, comments included.
 */
export async function* readEvents(response: Response, label: string, { onData }: { onData?: () => void } = {}): AsyncGenerator<unknown> {
  if (!response.body) throw new ProviderError(`${label} returned an empty stream`)
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    for (;;) {
      let chunk: Awaited<ReturnType<typeof reader.read>>
      try {
        chunk = await reader.read()
      } catch (error) {
        if (isTimeout(error)) throw new ProviderTimeoutError(`${label} request timed out`, { cause: error })
        if (isAbort(error)) throw new DOMException(`${label} request aborted`, 'AbortError')
        throw new ProviderError(`${label} stream failed`, { cause: error })
      }
      onData?.()
      const lines = (buffer + (chunk.value ?? '')).split(/\r?\n/)
      // Keep a partial last line for the next chunk.
      buffer = chunk.done ? '' : (lines.pop() ?? '')
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') return
        let event: unknown
        try {
          event = JSON.parse(data)
        } catch {
          throw new ProviderError(`${label} returned an invalid stream event`)
        }
        yield event
      }
      if (chunk.done) return
    }
  } finally {
    reader.cancel().catch(() => {})
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
