import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { ConfigurationError, ProviderError, ProviderTimeoutError, TokenExhaustionError } from '../src/errors.ts'
import { DEFAULT_OPENROUTER_BASE_URL, OpenAIChatClient } from '../src/llm.ts'
import type { Fetch } from '../src/http.ts'
import { buildService, loadSettings } from '../src/runtime.ts'
import { fakeFetch, json, sse, stream, timeout } from './fakes.ts'

describe('settings', () => {
  let directory: string

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'homeoremedica-'))
  })

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true })
  })

  it('defaults to HomoeoLM-1 models and reads provider keys', () => {
    const settings = loadSettings(
      {
        OPENROUTER_API_KEY: 'openrouter-key',
        MEMO_MEMORY_URL: 'https://memo.example/v1',
        MEMO_MEMORY_API_KEY: 'memory-key',
      },
      directory,
    )

    expect(settings).toEqual({
      openrouterApiKey: 'openrouter-key',
      executiveModel: 'google/gemma-4-26b-a4b-it',
      memoryUrl: 'https://memo.example/v1',
      memoryApiKey: 'memory-key',
      memoryModel: 'gemma-3-1b-it',
      maxOutputTokens: 8_192,
      budget: false,
      firebaseProjectId: undefined,
      firebaseApiKey: undefined,
      firebaseAuthDomain: undefined,
      webOrigins: [],
      minAndroidVersionCode: 0,
    })
  })

  it('prefers the environment, then .env.local, then .env', () => {
    writeFileSync(join(directory, '.env'), 'MEMO_EM_MODEL=from-env\nOPENROUTER_API_KEY=file-key\nMEMO_MEMORY_URL=\n')
    writeFileSync(join(directory, '.env.local'), 'export MEMO_EM_MODEL="from-local"\nMEMO_MAX_OUTPUT_TOKENS=1024\nMEMO_BUDGET=true\n')

    const settings = loadSettings({ OPENROUTER_API_KEY: 'env-key' }, directory)

    expect(settings.executiveModel).toBe('from-local')
    expect(settings.maxOutputTokens).toBe(1_024)
    expect(settings.budget).toBe(true)
    expect(settings.openrouterApiKey).toBe('env-key')
    expect(settings.memoryUrl).toBeUndefined()
  })

  it('reads the web origins as a comma-separated list', () => {
    const settings = loadSettings({ WEB_ORIGINS: 'https://homeoremedica.com, https://homeoremedica.web.app,' }, directory)

    expect(settings.webOrigins).toEqual(['https://homeoremedica.com', 'https://homeoremedica.web.app'])
  })

  it('reads the oldest Android build the API serves', () => {
    expect(loadSettings({ MIN_ANDROID_VERSION_CODE: '42' }, directory).minAndroidVersionCode).toBe(42)
    for (const code of ['-1', '4.2', 'latest', '9999999999']) {
      expect(() => loadSettings({ MIN_ANDROID_VERSION_CODE: code }, directory)).toThrow(/MIN_ANDROID_VERSION_CODE/)
    }
  })

  it.each(['0', '8193', 'many', '12.5'])('rejects MEMO_MAX_OUTPUT_TOKENS=%s', (value) => {
    expect(() => loadSettings({ MEMO_MAX_OUTPUT_TOKENS: value }, directory)).toThrow(ConfigurationError)
  })

  it('requires a valid http or https MEMO_MEMORY_URL and OPENROUTER_API_KEY to build the service', async () => {
    await expect(buildService(loadSettings({ OPENROUTER_API_KEY: 'k' }, directory))).rejects.toThrow(/MEMO_MEMORY_URL/)
    await expect(buildService(loadSettings({ MEMO_MEMORY_URL: 'ftp://invalid' }, directory))).rejects.toThrow(/http or https/)
    await expect(buildService(loadSettings({ MEMO_MEMORY_URL: 'http://' }, directory))).rejects.toThrow(/http or https/)
    await expect(buildService(loadSettings({ MEMO_MEMORY_URL: 'https://memo.example/v1' }, directory))).rejects.toThrow(
      /OPENROUTER_API_KEY/,
    )
  })
})

describe('OpenAI chat client', () => {
  const client = (fetch: Fetch, extra: Partial<ConstructorParameters<typeof OpenAIChatClient>[0]> = {}) =>
    new OpenAIChatClient({
      baseUrl: DEFAULT_OPENROUTER_BASE_URL,
      model: 'google/gemma-4-26b-a4b-it',
      apiKey: 'openrouter-key',
      requireApiKey: true,
      label: 'OpenRouter',
      maxAttempts: 1,
      fetch,
      ...extra,
    })

  const delta = (content: string, extra: Record<string, unknown> = {}) => ({ choices: [{ delta: { content }, ...extra }] })

  it('streams a chat completion and forwards tokens', async () => {
    const fetch = fakeFetch(sse(delta('Allen notes '), delta('restlessness.', { finish_reason: 'stop' }), { choices: [] }))
    const pieces: string[] = []

    const answer = await client(fetch).chatStream([{ role: 'user', content: 'Arsenicum?' }], {
      temperature: 0.3,
      maxTokens: 4_096,
      onToken: (text) => pieces.push(text),
    })

    expect(answer).toBe('Allen notes restlessness.')
    expect(pieces).toEqual(['Allen notes ', 'restlessness.'])
    expect(fetch.calls[0]).toMatchObject({
      url: `${DEFAULT_OPENROUTER_BASE_URL}/chat/completions`,
      method: 'POST',
      headers: {
        Authorization: 'Bearer openrouter-key',
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: {
        model: 'google/gemma-4-26b-a4b-it',
        messages: [{ role: 'user', content: 'Arsenicum?' }],
        temperature: 0.3,
        max_tokens: 4_096,
        stream: true,
      },
    })
  })

  it('falls back to reading a JSON completion when a server ignores stream=true', async () => {
    const fetch = fakeFetch(json({ choices: [{ message: { content: 'Plain JSON reply.' } }] }))
    const pieces: string[] = []

    const text = await client(fetch).chatStream([{ role: 'user', content: 'Hi' }], {
      onToken: (chunk) => pieces.push(chunk),
    })

    expect(text).toBe('Plain JSON reply.')
    expect(pieces).toEqual(['Plain JSON reply.'])
  })

  it.each(['', 'Partial answer'])(
    'rejects length-limited streaming responses (%j)',
    async (content) => {
      const fetch = fakeFetch(sse(delta(content, { finish_reason: 'length' })))

      await expect(client(fetch).chatStream([{ role: 'user', content: 'prompt' }])).rejects.toThrow(TokenExhaustionError)
    },
  )

  it('reads events split across chunks and CRLF line endings', async () => {
    const fetch = fakeFetch(stream('data: {"choices":[{"delta":{"con', 'tent":"Split."}}]}\r\n\r\n', 'data: [DONE]\r\n'))

    expect(await client(fetch).chatStream([{ role: 'user', content: 'prompt' }])).toBe('Split.')
  })

  it.each([
    sse({ choices: [] }),
    sse({ error: { message: 'provider secret' } }),
    sse(delta('Half'), { error: { message: 'provider secret' }, choices: [{ delta: { content: '' }, finish_reason: 'error' }] }),
    sse({ choices: 'none' }),
    sse(delta('  ')),
    stream('data: not json\n\n'),
    new Response(null, { status: 200 }),
  ])('rejects unusable streaming responses', async (response) => {
    await expect(client(fakeFetch(response)).chatStream([{ role: 'user', content: 'prompt' }])).rejects.toThrow(ProviderError)
  })

  it('repairs invalid JSON once via chatJson', async () => {
    const fetch = fakeFetch(
      json({ choices: [{ message: { content: 'Here you go, not json.' } }] }),
      json({ choices: [{ message: { content: '```json\n{"ok": true}\n```' } }] }),
    )

    expect(await client(fetch).chatJson([{ role: 'user', content: 'Return json' }])).toEqual({ ok: true })
    expect(fetch.calls).toHaveLength(2)
    expect(fetch.calls[1]?.body).toMatchObject({ temperature: 0 })
  })

  it('classifies timeouts without exposing details', async () => {
    const error = await client(fakeFetch(timeout()))
      .chat([{ role: 'user', content: 'prompt' }])
      .catch((err: unknown) => err)

    expect(error).toBeInstanceOf(ProviderTimeoutError)
    expect(String(error)).toMatch(/timed out/)
    expect(String(error)).not.toContain('timeout secret')
  })

  it('does not include provider response bodies in errors', async () => {
    const error = await client(fakeFetch(new Response('provider secret response', { status: 502 })))
      .chat([{ role: 'user', content: 'prompt' }])
      .catch((err: unknown) => err)

    expect(error).toBeInstanceOf(ProviderError)
    expect(String(error)).toMatch(/status 502/)
    expect(String(error)).not.toContain('provider secret response')
  })

  it.each([400, 401, 403, 404])('fails immediately without retrying HTTP %s', async (status) => {
    const chatFetch = fakeFetch(new Response('bad', { status }))
    await expect(client(chatFetch, { maxAttempts: 3 }).chat([{ role: 'user', content: 'prompt' }])).rejects.toThrow(
      `status ${status}`,
    )
    expect(chatFetch.calls).toHaveLength(1)

    const streamFetch = fakeFetch(new Response('bad', { status }))
    await expect(client(streamFetch, { maxAttempts: 3 }).chatStream([{ role: 'user', content: 'prompt' }])).rejects.toThrow(
      `status ${status}`,
    )
    expect(streamFetch.calls).toHaveLength(1)
  })

  it('aborts promptly without converting client abort to ProviderError', async () => {
    const controller = new AbortController()
    const fetch: Fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })
    setTimeout(() => controller.abort(), 15)

    const error = await client(fetch, { maxAttempts: 3 })
      .chat([{ role: 'user', content: 'prompt' }], { signal: controller.signal })
      .catch((err: unknown) => err)

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).name).toBe('AbortError')
  })

  const trickle = (chunks: string[], everyMs: number, close = true): Fetch => async (_url, init) => {
    const signal = init!.signal!
    const encoder = new TextEncoder()
    let timer: ReturnType<typeof setInterval> | undefined
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        signal.addEventListener('abort', () => (clearInterval(timer), controller.error(signal.reason)))
        timer = setInterval(() => {
          const chunk = chunks.shift()
          if (chunk !== undefined) return controller.enqueue(encoder.encode(chunk))
          clearInterval(timer)
          if (close) controller.close()
        }, everyMs)
      },
      cancel: () => clearInterval(timer),
    })
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
  }
  const event = (content: string) => `data: ${JSON.stringify(delta(content))}\n\n`

  it('streams a long answer past the idle limit while SSE comments arrive', async () => {
    const fetch = trickle([': OPENROUTER PROCESSING\n\n', ': OPENROUTER PROCESSING\n\n', event('Long '), event('answer.'), 'data: [DONE]\n\n'], 20)

    expect(
      await client(fetch, { streamTimeoutMs: 1_000, idleTimeoutMs: 50 }).chatStream([{ role: 'user', content: 'prompt' }]),
    ).toBe('Long answer.')
  })

  it.each([
    ['nothing arrives for the idle limit', 1_000, 30, false],
    ['the answer takes longer than the whole limit', 60, 1_000, true],
  ])('times out when %s', async (_, streamTimeoutMs, idleTimeoutMs, steady) => {
    const keepAlive = Array.from({ length: 100 }, () => ': OPENROUTER PROCESSING\n\n')
    const fetch = trickle(steady ? keepAlive : [event('Half')], 10, false)

    await expect(
      client(fetch, { streamTimeoutMs, idleTimeoutMs }).chatStream([{ role: 'user', content: 'prompt' }]),
    ).rejects.toBeInstanceOf(ProviderTimeoutError)
  })
})
