/** HTTP interface to the production HomeoRemedica chat pipeline. */

import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { createMiddleware } from 'hono/factory'
import { streamSSE } from 'hono/streaming'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'

import { BOOKS } from './books.ts'
import type { Accounts } from './accounts.ts'
import { type Settings, buildService, loadAccounts, loadSettings } from './runtime.ts'
import {
  type BookCatalog,
  type ChatList,
  type ChatOptions,
  type ChatRequest,
  ChatRequestSchema,
  type ChatResponse,
  type ChatRatings,
  type ChatSummary,
  type ClientConfig,
  type CompactRequest,
  CompactRequestSchema,
  type CompactResponse,
  answerRatings,
  FeedbackSchema,
  MergeAccountRequestSchema,
  SavedChatSchema,
  type WebChatResponse,
} from './contracts.ts'
import { advanceHistory } from './conversation.ts'
import { CHAT_SAVE_RATE_LIMITS, FEEDBACK_RATE_LIMITS, RateLimiter, TOTAL_CHAT_RATE_LIMITS, clientKey } from './rate-limit.ts'
import {
  ConfigurationError,
  FAILURE_DETAILS,
  type FailureKind,
  ProviderError,
  TokenExhaustionError,
  isAbort,
  isTimeout,
} from './errors.ts'

export interface ChatHandler {
  chat(request: ChatRequest, options?: ChatOptions): Promise<ChatResponse>
  compact(request: CompactRequest, options?: { signal?: AbortSignal }): Promise<CompactResponse>
  warmup?(options?: { signal?: AbortSignal }): Promise<boolean>
}

export interface AppDependencies {
  getService: () => Promise<ChatHandler>
  /** Sign-in and saved chats, or null when this server has no accounts. */
  getAccounts?: () => Accounts | null
  /** Origins of web pages served elsewhere that may call the API; none means same-origin only. */
  getWebOrigins?: () => readonly string[]
  /** The oldest Android versionCode the API still serves; 0 or none serves every build. */
  getMinAndroidVersionCode?: () => number
}

interface SignedIn {
  Variables: { accounts: Accounts; userId: string; verified: boolean; anonymous: boolean }
}

const FAILURE_STATUS: Record<FailureKind, ContentfulStatusCode> = {
  timeout: 504,
  provider: 502,
  token_exhaustion: 502,
  internal: 500,
}

const ACCOUNT_FAILURE = 'Your saved chats could not be reached. Please try again.'
const CHAT_ID = /^[A-Za-z0-9_-]{1,64}$/
// A long chat with every answer's sources fits well within this.
const MAX_SAVED_CHAT_BYTES = 8_000_000
// A question, the longest answer and the ids of its sources.
const MAX_FEEDBACK_BYTES = 64_000
// A Firebase ID token is ~1 KB; this leaves plenty of headroom.
const MAX_MERGE_BYTES = 16_384

/** Build the chat service once; a failed build is retried on the next request. */
export function productionDependencies({
  settings = loadSettings,
  build = buildService,
}: {
  settings?: () => Settings
  build?: (settings: Settings) => Promise<ChatHandler>
} = {}): AppDependencies {
  let service: Promise<ChatHandler> | undefined
  let accounts: Accounts | null | undefined
  let webOrigins: readonly string[] | undefined
  return {
    getAccounts: () => (accounts ??= loadAccounts(settings())),
    getWebOrigins: () => (webOrigins ??= settings().webOrigins),
    getMinAndroidVersionCode: () => settings().minAndroidVersionCode,
    getService() {
      // Share one in-flight build between concurrent requests. Conversation state stays in
      // the request and is never shared between browser sessions.
      service ??= Promise.resolve()
        .then(() => build(settings()))
        .catch((error: unknown) => {
          service = undefined
          throw error
        })
      return service
    },
  }
}

export function createApp(
  dependencies: AppDependencies = productionDependencies(),
  {
    rateLimiter = new RateLimiter(),
    totalRateLimiter = new RateLimiter(TOTAL_CHAT_RATE_LIMITS),
    saveRateLimiter = new RateLimiter(CHAT_SAVE_RATE_LIMITS),
    feedbackRateLimiter = new RateLimiter(FEEDBACK_RATE_LIMITS),
  }: {
    rateLimiter?: RateLimiter | null
    totalRateLimiter?: RateLimiter | null
    /** Counts the messages each user saves. */
    saveRateLimiter?: RateLimiter | null
    /** Counts the ratings each user sends. */
    feedbackRateLimiter?: RateLimiter | null
  } = {},
): Hono {
  const app = new Hono()

  // The web app hosted on another origin calls the API across origins. With none set, no CORS headers are sent.
  app.use('/api/*', async (c, next) => {
    const origins = dependencies.getWebOrigins?.() ?? []
    if (!origins.length) return next()
    return cors({
      origin: [...origins],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowHeaders: ['Authorization', 'Content-Type'],
      maxAge: 7200,
    })(c, next)
  })

  app.get('/api/health', (c) => c.json({ status: 'ok' }))

  app.post('/api/warmup', async (c) => {
    try {
      const service = await dependencies.getService()
      const warmed = (await service.warmup?.({ signal: c.req.raw.signal })) ?? false
      return c.json({ status: 'ok', warmed })
    } catch {
      return c.json({ status: 'ok', warmed: false })
    }
  })

  app.get('/api/books', (c) => c.json({ books: BOOKS } satisfies BookCatalog))

  app.get('/api/config', (c) =>
    c.json({
      auth: dependencies.getAccounts?.()?.config ?? null,
      minAndroidVersionCode: dependencies.getMinAndroidVersionCode?.() ?? 0,
    } satisfies ClientConfig),
  )

  const authenticate = (checkRevoked: boolean) =>
    createMiddleware<SignedIn>(async (c, next) => {
      const accounts = dependencies.getAccounts?.() ?? null
      if (!accounts) return c.json({ detail: 'Accounts are not available on this server.' }, 503)
      const token = c.req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
      const user = token ? await accounts.user(token, checkRevoked ? { checkRevoked: true } : undefined) : undefined
      if (!user) return c.json({ detail: 'Please sign in again.' }, 401)
      c.set('accounts', accounts)
      c.set('userId', user.id)
      c.set('verified', user.verified)
      c.set('anonymous', user.anonymous)
      await next()
    })
  const signedIn = authenticate(false)
  // Mutating routes check revocation so deleted accounts cannot recreate data during the token TTL.
  const signedInWrite = authenticate(true)

  const chatId = createMiddleware(async (c, next) => {
    if (!CHAT_ID.test(c.req.param('id') ?? '')) return c.json({ detail: 'Chat not found.' }, 404)
    await next()
  })

  app.get('/api/chats', signedIn, async (c) => {
    return c.json({ chats: await c.var.accounts.chats.list(c.var.userId) } satisfies ChatList)
  })

  app.delete('/api/chats', signedInWrite, async (c) => {
    await c.var.accounts.chats.deleteAll(c.var.userId)
    return c.body(null, 204)
  })

  app.get('/api/chats/:id', signedIn, chatId, async (c) => {
    const chat = await c.var.accounts.chats.get(c.var.userId, c.req.param('id'))
    return chat ? c.json(chat) : c.json({ detail: 'Chat not found.' }, 404)
  })

  app.put(
    '/api/chats/:id',
    signedInWrite,
    chatId,
    bodyLimit({ maxSize: MAX_SAVED_CHAT_BYTES, onError: (c) => c.json({ detail: 'This chat is too long to save.' }, 413) }),
    async (c) => {
      // Only a verified email or an anonymous guest session can save; unverified email sign-ups must verify first.
      if (!c.var.verified && !c.var.anonymous) return c.json({ detail: 'Verify your email address to save chats to your account.' }, 403)
      // Anonymous sessions share a limit by client address so minting new guest UIDs cannot multiply the limit.
      const limitKey = c.var.anonymous ? `anon:${clientKey(clientAddress(c))}` : c.var.userId
      const retryAfter = saveRateLimiter?.wait(limitKey)
      if (retryAfter !== undefined) {
        c.header('Retry-After', String(retryAfter))
        return c.json({ detail: 'Too many messages saved in a short time. Please try again later.' }, 429)
      }
      const saved = await readBody(c, SavedChatSchema)
      if (saved instanceof Response) return saved
      // A browser clock set in the future would keep a chat at the top of every list.
      const chat = { ...saved, updatedAt: Math.min(saved.updatedAt, Date.now()) }
      const id = c.req.param('id')
      const written = await c.var.accounts.chats.put(c.var.userId, id, chat)
      // A save resends the whole chat, so count only the messages the store had to write.
      saveRateLimiter?.add(limitKey, written)
      return c.json({ id, title: chat.title, updatedAt: chat.updatedAt } satisfies ChatSummary)
    },
  )

  app.get('/api/chats/:id/feedback', signedIn, chatId, async (c) => {
    const saved = await c.var.accounts.feedback.list(c.var.userId, c.req.param('id'))
    const ratings = Object.fromEntries([...saved].map(([messageId, feedback]) => [messageId, answerRatings(feedback)]))
    return c.json({ ratings } satisfies ChatRatings)
  })

  app.delete('/api/chats/:id', signedInWrite, chatId, async (c) => {
    const id = c.req.param('id')
    await c.var.accounts.chats.delete(c.var.userId, id)
    await c.var.accounts.feedback.deleteForChat(c.var.userId, id)
    return c.body(null, 204)
  })

  // One document per answer, so rating it again replaces the earlier ratings.
  app.put(
    '/api/feedback/:id',
    signedInWrite,
    bodyLimit({ maxSize: MAX_FEEDBACK_BYTES, onError: (c) => c.json({ detail: 'This feedback is too long to send.' }, 413) }),
    async (c) => {
      const id = c.req.param('id')
      if (!CHAT_ID.test(id)) return c.json({ detail: 'Not Found' }, 404)
      // As with saving, verified emails and anonymous guest sessions can rate; unverified email sign-ups must verify first.
      if (!c.var.verified && !c.var.anonymous) return c.json({ detail: 'Verify your email address to rate answers.' }, 403)
      const limitKey = c.var.anonymous ? `anon:${clientKey(clientAddress(c))}` : c.var.userId
      const retryAfter = feedbackRateLimiter?.take(limitKey)
      if (retryAfter !== undefined) {
        c.header('Retry-After', String(retryAfter))
        return c.json({ detail: 'Too many ratings in a short time. Please try again later.' }, 429)
      }
      const feedback = await readBody(c, FeedbackSchema)
      if (feedback instanceof Response) return feedback
      await c.var.accounts.feedback.put(c.var.userId, id, feedback)
      return c.body(null, 204)
    },
  )

  // Move an anonymous guest session's chats and ratings into a verified account, then remove the guest session.
  app.post(
    '/api/account/merge',
    signedInWrite,
    bodyLimit({ maxSize: MAX_MERGE_BYTES, onError: (c) => c.json({ detail: 'Request is too large.' }, 413) }),
    async (c) => {
      if (!c.var.verified || c.var.anonymous) {
        return c.json({ detail: 'Verify your email address to merge chats into your account.' }, 403)
      }
      const body = await readBody(c, MergeAccountRequestSchema)
      if (body instanceof Response) return body
      const from = await c.var.accounts.user(body.fromToken, { checkRevoked: true })
      if (!from || !from.anonymous) return c.json({ detail: 'Only an anonymous session can be merged.' }, 400)
      if (from.id === c.var.userId) return c.body(null, 204)
      await c.var.accounts.chats.moveAll(from.id, c.var.userId)
      await c.var.accounts.feedback.moveAll(from.id, c.var.userId)
      await c.var.accounts.chats.deleteAll(from.id)
      await c.var.accounts.deleteUser(from.id)
      return c.body(null, 204)
    },
  )

  // Delete the chats first, so a failure leaves an account the user can still sign in to.
  app.delete('/api/account', signedInWrite, async (c) => {
    await c.var.accounts.chats.deleteAll(c.var.userId)
    await c.var.accounts.deleteUser(c.var.userId)
    return c.body(null, 204)
  })

  // Check the client first, so a client over its own limit does not use up everyone's. A compaction
  // asked for by itself costs a model call too, so it counts as a question.
  const limited = (client: RateLimiter | null, total: RateLimiter | null) =>
    createMiddleware(async (c, next) => {
      const limits = [
        [client, clientKey(clientAddress(c)), 'Too many questions in a short time. Please wait a minute and try again.'],
        [total, 'all', 'HomeoRemedica has answered all the questions it can for now. Please try again later.'],
      ] as const
      for (const [limiter, key, detail] of limits) {
        const retryAfter = limiter?.take(key)
        if (retryAfter === undefined) continue
        c.header('Retry-After', String(retryAfter))
        return c.json({ detail }, 429)
      }
      await next()
    })
  const questionLimits = limited(rateLimiter, totalRateLimiter)
  app.post('/api/chat', questionLimits)
  app.post('/api/chat/compact', questionLimits)

  app.post('/api/chat', async (c) => {
    const request = await readBody(c, ChatRequestSchema)
    if (request instanceof Response) return request

    let service: ChatHandler
    try {
      service = await dependencies.getService()
    } catch (error) {
      return setupFailure(c, error, 'Failed to initialize production chat')
    }

    const complete = ({ compacted, ...response }: ChatResponse): WebChatResponse => {
      const { history, summary } = compacted ?? request
      return {
        ...response,
        history: advanceHistory(history, request.message, response.answer, summary),
        ...(summary !== undefined && { summary }),
      }
    }

    // Clients ask for a stream: `progress`, `sources`, then `text` pieces, then `done` or `error`.
    if (c.req.header('Accept')?.includes('text/event-stream')) {
      return streamSSE(c, async (stream) => {
        const controller = new AbortController()
        let writes = Promise.resolve()
        const send = (event: string, data: unknown) => {
          writes = writes.then(() => stream.writeSSE({ event, data: JSON.stringify(data) }))
        }
        // Keep proxies and client sockets alive across scale-to-zero GPU wakeups or deep retrieval.
        const keepalive = setInterval(() => {
          if (controller.signal.aborted) return
          writes = writes.then(async () => {
            if (!controller.signal.aborted) await stream.write(': keepalive\n\n')
          }).catch(() => {})
        }, 15_000)
        keepalive.unref?.()
        stream.onAbort(() => {
          clearInterval(keepalive)
          controller.abort()
        })
        try {
          const response = await service.chat(request, {
            onProgress: (stage) => send('progress', { stage }),
            onSources: (sources) => send('sources', sources),
            onText: (text) => send('text', { text }),
            signal: controller.signal,
          })
          if (!controller.signal.aborted) send('done', complete(response))
        } catch (error) {
          if (!controller.signal.aborted && !isAbort(error)) {
            send('error', { detail: chatFailure(error).detail })
          }
        } finally {
          clearInterval(keepalive)
        }
        // A closed connection rejects the remaining writes; there is no one left to tell.
        await writes.catch(() => {})
      })
    }

    try {
      return c.json(complete(await service.chat(request, { signal: c.req.raw.signal })))
    } catch (error) {
      if (c.req.raw.signal.aborted || isAbort(error)) return c.body(null, 499 as ContentfulStatusCode)
      const { detail, status } = chatFailure(error)
      return c.json({ detail }, status)
    }
  })

  // Released Android builds compact a chat themselves before asking; newer clients leave it to `/api/chat`.
  app.post('/api/chat/compact', async (c) => {
    const request = await readBody(c, CompactRequestSchema)
    if (request instanceof Response) return request

    let service: ChatHandler
    try {
      service = await dependencies.getService()
    } catch (error) {
      return setupFailure(c, error, 'Failed to initialize production chat')
    }
    try {
      return c.json(await service.compact(request, { signal: c.req.raw.signal }))
    } catch (error) {
      if (c.req.raw.signal.aborted || isAbort(error)) return c.body(null, 499 as ContentfulStatusCode)
      const { detail, status } = chatFailure(error)
      return c.json({ detail }, status)
    }
  })

  app.all('/api/*', (c) => c.json({ detail: 'Not Found' }, 404))

  app.onError((error, c) => {
    console.error('Unhandled API error', error)
    const accountRoute = /^\/api\/(chats|account)(\/|$)/.test(c.req.path)
    return c.json({ detail: accountRoute ? ACCOUNT_FAILURE : FAILURE_DETAILS.internal }, 500)
  })

  return app
}

// Cloud Run appends the connecting address to X-Forwarded-For, so a client cannot forge the last
// entry. Without a proxy in front, every client shares one limit.
function clientAddress(c: Context): string {
  return c.req.header('X-Forwarded-For')?.split(',').at(-1)?.trim() || 'direct'
}

// Answer with the useful validation message without echoing a user's history or input.
async function readBody<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S> | Response> {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ detail: 'request body must be valid JSON' }, 422)
  }
  const parsed = schema.safeParse(body)
  return parsed.success ? parsed.data : c.json({ detail: parsed.error.issues[0]?.message ?? 'invalid request' }, 422)
}

function chatFailure(error: unknown): { detail: string; status: ContentfulStatusCode } {
  console.error('Production chat failed', error)
  const kind = failureKind(error)
  return { detail: FAILURE_DETAILS[kind], status: FAILURE_STATUS[kind] }
}

// Anything that is not a provider's failure is internal.
function failureKind(error: unknown): FailureKind {
  if (error instanceof TokenExhaustionError) return 'token_exhaustion'
  if (isTimeout(error)) return 'timeout'
  if (error instanceof ProviderError) return 'provider'
  return 'internal'
}

function setupFailure(c: Context, error: unknown, logMessage: string) {
  if (error instanceof ConfigurationError) {
    return c.json(
      {
        detail:
          'The production chat is not configured. Check OPENROUTER_API_KEY, MEMO_MEMORY_URL ' +
          'and the MEMO_ settings in .env, then restart the API.',
      },
      503,
    )
  }
  console.error(logMessage, error)
  return c.json({ detail: FAILURE_DETAILS.internal }, 500)
}
