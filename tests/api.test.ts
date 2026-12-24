import { describe, expect, it, vi } from 'vitest'

import { type AppDependencies, type ChatHandler, createApp, productionDependencies } from '../src/app.ts'
import { BOOKS } from '../src/books.ts'
import type {
  ChatOptions,
  ChatRequest,
  ChatResponse,
  CompactRequest,
  CompactResponse,
} from '../src/contracts.ts'
import { ConfigurationError, ProviderError, ProviderTimeoutError, TokenExhaustionError } from '../src/errors.ts'
import { pingHealth } from '../src/llm.ts'
import { RateLimiter } from '../src/rate-limit.ts'
import type { Settings } from '../src/runtime.ts'

const INTERNAL = 'Something went wrong while preparing the answer. Please try again.'

class StubService implements ChatHandler {
  readonly requests: ChatRequest[] = []
  readonly compactions: CompactRequest[] = []
  failure: unknown = null
  answer = "Historical reference only. Kent's Repertory lists irritability under Nux vomica."
  compacted: CompactResponse | undefined

  async chat(request: ChatRequest, { onProgress, onSources, onText }: ChatOptions = {}): Promise<ChatResponse> {
    this.requests.push(request)
    if (this.failure !== null) throw this.failure
    const response: ChatResponse = {
      answer: this.answer,
      corpusVersion: 'HomeoLM-1',
      model: 'google/gemma-4-26b-a4b-it',
      sources: [],
      ...(this.compacted && { compacted: this.compacted }),
    }
    onProgress?.('Grounding query…')
    onSources?.(response.sources)
    onProgress?.('Synthesizing answer…')
    for (const word of this.answer.split(/(?<= )/)) onText?.(word)
    return response
  }

  async compact(request: CompactRequest): Promise<CompactResponse> {
    this.compactions.push(request)
    if (this.failure !== null) throw this.failure
    return { summary: 'The user asked about Nux vomica.', history: request.history.slice(-2) }
  }

  warmed = true
  warmupCalls = 0
  async warmup(): Promise<boolean> {
    this.warmupCalls++
    if (this.failure !== null) throw this.failure
    return this.warmed
  }
}

const unexpected = (message: string) => () => {
  throw new Error(message)
}

function setup(
  overrides: Partial<AppDependencies> = {},
  rateLimiter: RateLimiter | null = null,
  totalRateLimiter: RateLimiter | null = null,
) {
  const service = new StubService()
  const app = createApp(
    {
      getService: async () => service,
      ...overrides,
    },
    {
      rateLimiter,
      totalRateLimiter,
    },
  )
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  const postStream = (body: unknown) => post(body, { Accept: 'text/event-stream' })
  return { app, service, post, postStream }
}

/** Parse a server-sent event stream into `[event, data]` pairs. */
async function events(response: Response): Promise<[string, any][]> {
  return (await response.text())
    .split('\n\n')
    .filter((block) => block && !block.startsWith(':'))
    .map((block) => {
      const field = (name: string) => block.match(new RegExp(`^${name}: ?(.*)$`, 'm'))?.[1] ?? ''
      return [field('event'), JSON.parse(field('data'))]
    })
}

const read = (response: Response): Promise<any> => response.json()

function quiet() {
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

it('health needs neither corpus nor provider configuration', async () => {
  const { app } = setup({ getService: unexpected('health must not initialize chat') })

  const response = await app.request('/api/health')

  expect(response.status).toBe(200)
  expect(await read(response)).toEqual({ status: 'ok' })
})

it('books returns the five HomeoLM-1 texts without initializing providers', async () => {
  const { app } = setup({ getService: unexpected('listing books must not construct chat providers') })

  const response = await app.request('/api/books')

  expect(response.status).toBe(200)
  expect(await read(response)).toEqual({ books: BOOKS })
  expect(BOOKS).toHaveLength(5)
})

it('forwards history and mode and returns no passage sources', async () => {
  const { service, post } = setup()
  const history = [
    { role: 'user', content: 'First question?' },
    { role: 'assistant', content: 'First answer.' },
  ]

  const response = await post({ message: '  What about irritability?  ', history, mode: 'deep' })

  expect(response.status).toBe(200)
  expect(service.requests).toEqual([{ message: 'What about irritability?', history, mode: 'deep' }])
  expect(await read(response)).toEqual({
    answer: service.answer,
    corpusVersion: 'HomeoLM-1',
    model: 'google/gemma-4-26b-a4b-it',
    history: [...history, { role: 'user', content: 'What about irritability?' }, { role: 'assistant', content: service.answer }],
    sources: [],
  })
})

describe('streamed chat', () => {
  it('sends progress, empty sources, answer text, then the completed response', async () => {
    const { service, postStream } = setup()
    service.answer = 'Kent lists irritability.'

    const response = await postStream({ message: 'What about irritability?' })

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/event-stream')
    const received = await events(response)
    expect(received.map(([event]) => event)).toEqual(['progress', 'sources', 'progress', 'text', 'text', 'text', 'done'])
    expect(received[0]![1]).toEqual({ stage: 'Grounding query…' })
    expect(received[1]![1]).toEqual([])
    expect(received[2]![1]).toEqual({ stage: 'Synthesizing answer…' })
    expect(received.slice(3, -1).map(([, data]) => data.text).join('')).toBe(service.answer)
    const done = received.at(-1)![1]
    expect(done.answer).toBe(service.answer)
    expect(done.sources).toEqual([])
    expect(done.history).toEqual([
      { role: 'user', content: 'What about irritability?' },
      { role: 'assistant', content: service.answer },
    ])
  })

  it('reports chat failures as an error event without details', async () => {
    quiet()
    const { service, postStream } = setup()
    service.failure = new ProviderTimeoutError('private-secret')

    const response = await postStream({ message: 'question' })

    const text = await response.clone().text()
    expect(await events(response)).toEqual([['error', { detail: 'The request took too long. Please try again.' }]])
    expect(text).not.toContain('private-secret')
  })

  it('reports unexpected errors as an internal error event', async () => {
    quiet()
    const { service, postStream } = setup()
    service.failure = new TypeError('private-secret')

    expect(await events(await postStream({ message: 'question' }))).toEqual([['error', { detail: INTERNAL }]])
  })

  it('rejects invalid requests with JSON before streaming', async () => {
    const { service, postStream } = setup()

    const response = await postStream({ message: '  ' })

    expect(response.status).toBe(422)
    expect(typeof (await read(response)).detail).toBe('string')
    expect(service.requests).toEqual([])
  })
})

it('starts a new conversation with an empty history and defaults mode to fast', async () => {
  const { service, post } = setup()

  const first = await post({ message: 'First question?' })
  const second = await post({ message: 'After clearing?', history: [] })

  expect([first.status, second.status]).toEqual([200, 200])
  expect(service.requests.map((request) => [request.history, request.mode])).toEqual([
    [[], 'fast'],
    [[], 'fast'],
  ])
  expect((await read(second)).history[0].content).toBe('After clearing?')
})

it('retains the latest twenty history turns', async () => {
  const { service, post } = setup()
  const history = Array.from({ length: 20 }, (_, number) => ({
    role: number % 2 === 0 ? 'user' : 'assistant',
    content: `old ${number}`,
  }))

  const response = await post({ message: 'New question?', history })

  expect(response.status).toBe(200)
  const retained = (await read(response)).history
  expect(retained).toHaveLength(20)
  expect(retained.slice(0, 18)).toEqual(history.slice(2))
  expect(retained.slice(-2)).toEqual([
    { role: 'user', content: 'New question?' },
    { role: 'assistant', content: service.answer },
  ])
})

it('limits history characters and truncates the answer only in history', async () => {
  const { service, post } = setup()
  const history = [...'abcd'].map((character, index) => ({
    role: index % 2 ? ('assistant' as const) : ('user' as const),
    content: character.repeat(4_000),
  }))
  service.answer = 'answer '.repeat(700)

  const response = await post({ message: 'New question?', history })

  expect(response.status).toBe(200)
  const body = await read(response)
  expect(body.answer).toBe(service.answer)
  expect(body.history).toEqual([
    ...history.slice(2),
    { role: 'user', content: 'New question?' },
    { role: 'assistant', content: service.answer.slice(0, 4_000).trim() },
  ])
  expect(body.history.reduce((total: number, turn: { content: string }) => total + turn.content.length, 0)).toBeLessThanOrEqual(16_000)
})

it('counts a compacted chat’s summary against the history limit', async () => {
  const { service, post } = setup()
  const history = [...'abc'].map((character, index) => ({
    role: index % 2 ? ('assistant' as const) : ('user' as const),
    content: character.repeat(4_000),
  }))
  const summary = 's'.repeat(3_990)

  const response = await post({ message: 'New question?', history, summary })

  expect(response.status).toBe(200)
  expect(service.requests[0]?.summary).toBe(summary)
  expect((await read(response)).history).toEqual([
    ...history.slice(1),
    { role: 'user', content: 'New question?' },
    { role: 'assistant', content: service.answer },
  ])
})

describe('compaction', () => {
  const history = [
    { role: 'user' as const, content: 'Tell me about Nux vomica.' },
    { role: 'assistant' as const, content: 'Nux vomica suits irritable patients.' },
    { role: 'user' as const, content: 'What about Sepia?' },
    { role: 'assistant' as const, content: 'Sepia is indifferent to loved ones.' },
  ]

  it('answers a condensed chat with its new summary and the history after it', async () => {
    const { service, post } = setup()
    service.compacted = { summary: 'The user asked about Nux vomica.', history: history.slice(2) }

    const body = await read(await post({ message: 'New question?', history, summary: 'Earlier summary.' }))

    expect(body.summary).toBe('The user asked about Nux vomica.')
    expect(body.history).toEqual([
      ...history.slice(2),
      { role: 'user', content: 'New question?' },
      { role: 'assistant', content: service.answer },
    ])
    expect(body).not.toHaveProperty('compacted')
  })

  it('answers any other chat with the summary it came with', async () => {
    const { post } = setup()

    expect((await read(await post({ message: 'New question?', history, summary: 'Earlier summary.' }))).summary).toBe('Earlier summary.')
    expect(await read(await post({ message: 'New question?', history }))).not.toHaveProperty('summary')
  })

  const compact = (app: ReturnType<typeof setup>['app'], body: unknown, headers: Record<string, string> = {}) =>
    app.request('/api/chat/compact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })

  it('returns the summary and the history to keep', async () => {
    const { app, service } = setup()

    const response = await compact(app, { history, summary: 'Earlier summary.' })

    expect(response.status).toBe(200)
    expect(service.compactions).toEqual([{ history, summary: 'Earlier summary.' }])
    expect(await read(response)).toEqual({ summary: 'The user asked about Nux vomica.', history: history.slice(2) })
  })

  it.each([
    { history: history.slice(2) },
    { history: [] },
    { history, summary: '  ' },
    { history, unexpected: 'field' },
  ])('rejects %j', async (payload) => {
    const { app, service } = setup()

    const response = await compact(app, payload)

    expect(response.status).toBe(422)
    expect(service.compactions).toEqual([])
  })

  it('has friendly failure details', async () => {
    quiet()
    const { app, service } = setup()
    service.failure = new ProviderTimeoutError('private-secret')

    const response = await compact(app, { history })

    expect(response.status).toBe(504)
    expect(await read(response)).toEqual({ detail: 'The request took too long. Please try again.' })
  })

  it('counts as a question against the rate limit', async () => {
    const { app, post } = setup({}, new RateLimiter([{ limit: 1, windowMs: 60_000 }]))

    expect((await post({ message: 'question' })).status).toBe(200)
    const limited = await compact(app, { history })

    expect(limited.status).toBe(429)
    expect((await read(limited)).detail).toMatch(/Too many questions/)
  })
})

it('ignores the symptoms and diseases older Android builds send', async () => {
  const { service, post } = setup()

  const response = await post({ message: 'question', symptoms: ['thirst'], diseases: ['fever'] })

  expect(response.status).toBe(200)
  expect(service.requests).toEqual([{ message: 'question', history: [], mode: 'fast' }])
})

describe('invalid requests are rejected before chat', () => {
  it.each([
    { message: '  ' },
    { message: 'a'.repeat(4_001) },
    { message: 42 },
    {},
    { message: 'question', mode: 'turbo' },
    { message: 'question', bookIds: ['kent_repertory'] },
    { message: 'question', history: [{ role: 'system', content: 'hidden' }] },
    { message: 'question', history: Array(21).fill({ role: 'user', content: 'a' }) },
    { message: 'question', history: Array(5).fill({ role: 'user', content: 'a'.repeat(4_000) }) },
    { message: 'question', unexpected: 'field' },
    [],
  ])('%j', async (payload) => {
    const { service, post } = setup()

    const response = await post(payload)

    expect(response.status).toBe(422)
    expect(typeof (await read(response)).detail).toBe('string')
    expect(service.requests).toEqual([])
  })

  it('rejects malformed JSON', async () => {
    const { app } = setup()

    const response = await app.request('/api/chat', { method: 'POST', body: '{"message":' })

    expect(response.status).toBe(422)
  })

  it('does not echo the rejected input', async () => {
    const { post } = setup()

    const response = await post({ message: 'question', history: [{ role: 'system', content: 'private-secret' }] })

    expect(await response.text()).not.toContain('private-secret')
  })
})

it.each<[Error, number, string]>([
  [new ProviderTimeoutError('private-secret'), 504, 'The request took too long. Please try again.'],
  [new DOMException('private-secret', 'TimeoutError'), 504, 'The request took too long. Please try again.'],
  [new ProviderError('private-secret'), 502, 'HomeoRemedica could not answer just now. Please try again shortly.'],
  [new TokenExhaustionError(), 502, 'The answer was too long to finish. Try asking about fewer things at once.'],
])('%s failures have friendly details', async (failure, status, detail) => {
  quiet()
  const { service, post } = setup()
  service.failure = failure

  const response = await post({ message: 'question' })

  expect(response.status).toBe(status)
  expect(await read(response)).toEqual({ detail })
})

it.each([new Error('private-secret'), new RangeError('private-secret')])(
  'unexpected chat errors do not leak details (%s)',
  async (failure) => {
    quiet()
    const { service, post } = setup()
    service.failure = failure

    const response = await post({ message: 'question' })

    expect(response.status).toBe(500)
    expect(await read(response)).toEqual({ detail: INTERNAL })
  },
)

it('missing provider configuration has a safe setup detail', async () => {
  const { post } = setup({
    getService: async () => {
      throw new ConfigurationError('MEMO_MEMORY_URL is required; private-secret')
    },
  })

  const response = await post({ message: 'question' })

  expect(response.status).toBe(503)
  const { detail } = await read(response)
  expect(detail).toContain('OPENROUTER_API_KEY')
  expect(detail).toContain('MEMO_MEMORY_URL')
  expect(detail).not.toContain('private-secret')
})

it('unexpected setup errors do not leak details', async () => {
  quiet()
  const { post } = setup({
    getService: async () => {
      throw new TypeError('private-secret')
    },
  })

  const response = await post({ message: 'question' })

  expect(response.status).toBe(500)
  expect(await read(response)).toEqual({ detail: INTERNAL })
})

it('rate-limits chat by the address Cloud Run appends', async () => {
  const { service, post } = setup({}, new RateLimiter([{ limit: 1, windowMs: 60_000 }]))
  const from = (forwardedFor: string) => post({ message: 'question' }, { 'X-Forwarded-For': forwardedFor })

  expect((await from('203.0.113.1')).status).toBe(200)
  const limited = await from('198.51.100.9, 203.0.113.1')
  expect((await from('203.0.113.2')).status).toBe(200)

  expect(limited.status).toBe(429)
  expect(limited.headers.get('Retry-After')).toBe('60')
  expect((await read(limited)).detail).toMatch(/Too many questions/)
  expect(service.requests).toHaveLength(2)
})

it('rate-limits an IPv6 client by its /64', async () => {
  const { post } = setup({}, new RateLimiter([{ limit: 1, windowMs: 60_000 }]))
  const from = (forwardedFor: string) => post({ message: 'question' }, { 'X-Forwarded-For': forwardedFor })

  expect((await from('2001:db8:1:2::1')).status).toBe(200)
  expect((await from('2001:db8:1:2:ffff::9')).status).toBe(429)
  expect((await from('2001:db8:1:3::1')).status).toBe(200)
})

it('caps chat across all clients without counting a client over its own limit', async () => {
  const { service, post } = setup(
    {},
    new RateLimiter([{ limit: 1, windowMs: 60_000 }]),
    new RateLimiter([{ limit: 2, windowMs: 60 * 60_000 }]),
  )
  const from = (forwardedFor: string) => post({ message: 'question' }, { 'X-Forwarded-For': forwardedFor })

  expect((await from('203.0.113.1')).status).toBe(200)
  expect((await from('203.0.113.1')).status).toBe(429)
  expect((await from('203.0.113.2')).status).toBe(200)
  const limited = await from('203.0.113.3')

  expect(limited.status).toBe(429)
  expect(limited.headers.get('Retry-After')).toBe('3600')
  expect((await read(limited)).detail).toMatch(/try again later/)
  expect(service.requests).toHaveLength(2)
})

it('returns JSON 404s for unknown API routes', async () => {
  const { app } = setup()

  const response = await app.request('/api/missing')

  expect(response.status).toBe(404)
  expect(await read(response)).toEqual({ detail: 'Not Found' })
})

describe('web origins', () => {
  const ORIGIN = 'https://homeoremedica.com'
  const app = (webOrigins: string[]) =>
    createApp({ getService: async () => new StubService(), getWebOrigins: () => webOrigins }, { rateLimiter: null })

  it('lets an allowed origin read the response', async () => {
    const response = await app([ORIGIN, 'https://homeoremedica.web.app']).request('/api/health', { headers: { Origin: ORIGIN } })

    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(response.headers.get('Vary')).toContain('Origin')
  })

  it('lets an allowed origin read a streamed answer and an error', async () => {
    const chat = await app([ORIGIN]).request('/api/chat', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ message: 'Remedy for fever?', history: [] }),
    })
    const missing = await app([ORIGIN]).request('/api/missing', { headers: { Origin: ORIGIN } })

    expect(chat.headers.get('Content-Type')).toContain('text/event-stream')
    expect(chat.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(missing.status).toBe(404)
    expect(missing.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
  })

  it('does not let any other origin read the response', async () => {
    const response = await app([ORIGIN]).request('/api/health', { headers: { Origin: 'https://example.com' } })

    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('answers the preflight check for signed-in requests', async () => {
    const response = await app([ORIGIN]).request('/api/chats/chat-1', {
      method: 'OPTIONS',
      headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'authorization,content-type' },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET,POST,PUT,DELETE')
    expect(response.headers.get('Access-Control-Allow-Headers')).toBe('Authorization,Content-Type')
    expect(response.headers.get('Access-Control-Max-Age')).toBe('7200')
  })

  it('sends no CORS headers when no origins are set', async () => {
    const response = await app([]).request('/api/health', { headers: { Origin: ORIGIN } })

    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(response.headers.get('Vary')).toBeNull()
  })
})

describe('production dependencies', () => {
  const settings: Settings = {
    openrouterApiKey: 'openrouter-key',
    executiveModel: 'google/gemma-4-26b-a4b-it',
    memoryUrl: 'https://memory.example/v1',
    memoryApiKey: 'memory-key',
    memoryModel: 'gemma-3-1b-it',
    maxOutputTokens: 8_192,
    paraphrases: 1,
    budget: false,
    firebaseProjectId: undefined,
    firebaseApiKey: undefined,
    firebaseAuthDomain: undefined,
    webOrigins: [],
    minAndroidVersionCode: 0,
    dodoApiKey: undefined,
    dodoWebhookSecret: undefined,
    dodoProProductId: undefined,
    dodoEnvironment: 'test_mode',
    billingReturnUrl: 'https://homeoremedica.com/billing',
    proPriceLabel: '₹999 / month',
  }

  it('builds the service once, even for concurrent requests', async () => {
    const stub = new StubService()
    const build = vi.fn(async () => stub)
    const dependencies = productionDependencies({ settings: () => settings, build })

    const services = await Promise.all([dependencies.getService(), dependencies.getService()])

    expect(services).toEqual([stub, stub])
    expect(await dependencies.getService()).toBe(stub)
    expect(build).toHaveBeenCalledExactlyOnceWith(settings)
  })

  it('retries a failed service build on the next request', async () => {
    const stub = new StubService()
    const build = vi
      .fn<() => Promise<ChatHandler>>()
      .mockRejectedValueOnce(new ConfigurationError('missing'))
      .mockResolvedValue(stub)
    const dependencies = productionDependencies({ settings: () => settings, build })

    await expect(dependencies.getService()).rejects.toThrow(ConfigurationError)
    expect(await dependencies.getService()).toBe(stub)
    expect(build).toHaveBeenCalledTimes(2)
  })

  it('reads the web origins from the settings', () => {
    const dependencies = productionDependencies({ settings: () => ({ ...settings, webOrigins: ['https://homeoremedica.com'] }) })

    expect(dependencies.getWebOrigins?.()).toEqual(['https://homeoremedica.com'])
  })

  it('tells the Android app the oldest build the API serves', async () => {
    const dependencies = productionDependencies({ settings: () => ({ ...settings, minAndroidVersionCode: 42 }) })
    const response = await createApp({ ...dependencies, getAccounts: () => null }, { rateLimiter: null }).request('/api/config')

    expect(await response.json()).toEqual({ auth: null, minAndroidVersionCode: 42, billingEnabled: false })
  })

  it('exposes POST /api/warmup and fails softly when unconfigured or failing', async () => {
    const { app, service } = setup()
    const ok = await app.request('/api/warmup', { method: 'POST' })
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ status: 'ok', warmed: true })
    expect(service.warmupCalls).toBe(1)

    service.failure = new ConfigurationError('not configured')
    const soft = await app.request('/api/warmup', { method: 'POST' })
    expect(soft.status).toBe(200)
    expect(await soft.json()).toEqual({ status: 'ok', warmed: false })
  })

  it('sends Authorization Bearer on pingHealth only when an apiKey is provided', async () => {
    const headersSeen: Headers[] = []
    const fakeFetch = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      headersSeen.push(new Headers(init?.headers))
      return new Response('{"status":"ok"}', { status: 200 })
    })
    expect(await pingHealth('https://memo.example/v1', { apiKey: 'memo-secret', fetch: fakeFetch })).toBe(true)
    expect(await pingHealth('https://memo.example/v1', { fetch: fakeFetch })).toBe(true)
    expect(fakeFetch).toHaveBeenCalledTimes(2)
    expect(headersSeen[0]?.get('Authorization')).toBe('Bearer memo-secret')
    expect(headersSeen[1]?.get('Authorization')).toBeNull()
  })
})
