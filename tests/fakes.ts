import type { Accounts, ChatStore, FeedbackStore } from '../src/accounts.ts'
import type { ChatSummary, Feedback, SavedChat, SavedConversation } from '../src/contracts.ts'
import type { Fetch } from '../src/http.ts'

export interface FetchCall {
  url: string
  method: string | undefined
  headers: Record<string, string>
  body: unknown
}

/** A fetch that replays the given responses in order and records each request. */
export function fakeFetch(...responses: (Response | Error)[]): Fetch & { calls: FetchCall[] } {
  const calls: FetchCall[] = []
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method,
      headers: { ...(init?.headers as Record<string, string>) },
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    })
    const next = responses.shift()
    if (!next) throw new Error('unexpected request')
    if (next instanceof Error) throw next
    return next
  }
  return Object.assign(fetchImpl as Fetch, { calls })
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A server-sent event stream with one `data:` line per event, delivered in the given chunks. */
export function sse(...events: unknown[]): Response {
  return stream(`${events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`)
}

export function stream(...chunks: string[]): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

export function timeout(): Error {
  return new DOMException('timeout secret', 'TimeoutError')
}

/** Chats kept in memory, keyed by user and chat. */
export class MemoryChatStore implements ChatStore {
  readonly users = new Map<string, Map<string, SavedChat>>()
  failure: Error | null = null

  #chats(userId: string) {
    if (this.failure) throw this.failure
    let chats = this.users.get(userId)
    if (!chats) this.users.set(userId, (chats = new Map()))
    return chats
  }

  async list(userId: string): Promise<ChatSummary[]> {
    return [...this.#chats(userId)]
      .map(([id, { title, updatedAt }]) => ({ id, title, updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }

  async get(userId: string, chatId: string): Promise<SavedConversation | null> {
    const chat = this.#chats(userId).get(chatId)
    return chat ? { messages: chat.messages, history: chat.history, summary: chat.summary, updatedAt: chat.updatedAt } : null
  }

  async put(userId: string, chatId: string, chat: SavedChat): Promise<number> {
    const chats = this.#chats(userId)
    const previous = chats.get(chatId)
    const overlap = Math.min(previous?.messages.length ?? 0, chat.messages.length)
    let written = Math.max(0, chat.messages.length - overlap)
    for (let index = 0; index < overlap; index++) {
      if (JSON.stringify(previous!.messages[index]) !== JSON.stringify(chat.messages[index])) written++
    }
    chats.set(chatId, chat)
    return written
  }

  async delete(userId: string, chatId: string) {
    this.#chats(userId).delete(chatId)
  }

  async deleteAll(userId: string) {
    this.#chats(userId)
    this.users.delete(userId)
  }

  async moveAll(fromUserId: string, toUserId: string) {
    const target = this.#chats(toUserId)
    for (const [id, chat] of this.#chats(fromUserId)) {
      if (!target.has(id)) target.set(id, chat)
    }
  }
}

/** Ratings kept in memory, keyed by `userId/feedbackId`. */
export class MemoryFeedbackStore implements FeedbackStore {
  readonly saved = new Map<string, Feedback>()
  failure: Error | null = null

  async put(userId: string, feedbackId: string, feedback: Feedback) {
    if (this.failure) throw this.failure
    this.saved.set(`${userId}/${feedbackId}`, feedback)
  }

  async list(userId: string, chatId: string) {
    if (this.failure) throw this.failure
    const prefix = `${userId}/${chatId}-`
    const ratings = new Map<number, Feedback>()
    for (const [key, feedback] of this.saved) {
      const messageId = key.slice(prefix.length)
      if (key.startsWith(prefix) && /^\d+$/.test(messageId)) ratings.set(Number(messageId), feedback)
    }
    return ratings
  }

  async deleteForChat(userId: string, chatId: string) {
    if (this.failure) throw this.failure
    const prefix = `${userId}/${chatId}-`
    for (const key of [...this.saved.keys()]) {
      if (key.startsWith(prefix) && /^\d+$/.test(key.slice(prefix.length))) this.saved.delete(key)
    }
  }

  async moveAll(fromUserId: string, toUserId: string) {
    if (this.failure) throw this.failure
    const prefix = `${fromUserId}/`
    for (const [key, feedback] of [...this.saved]) {
      if (!key.startsWith(prefix)) continue
      const targetKey = `${toUserId}/${key.slice(prefix.length)}`
      if (!this.saved.has(targetKey)) this.saved.set(targetKey, feedback)
    }
  }
}

/** Accounts whose ID tokens are `token-<userId>`, `token-<userId>-unverified`, or `token-<userId>-anon`. */
export function fakeAccounts(
  chats = new MemoryChatStore(),
  feedback = new MemoryFeedbackStore(),
  emails: Record<string, string> = {},
): Accounts & {
  chats: MemoryChatStore
  feedback: MemoryFeedbackStore
  deleted: string[]
  authChecks: boolean[]
  emails: Record<string, string>
} {
  const deleted: string[] = []
  const authChecks: boolean[] = []
  return {
    config: { apiKey: 'public-key', authDomain: 'test.firebaseapp.com', projectId: 'test' },
    chats,
    feedback,
    deleted,
    authChecks,
    emails,
    async user(idToken, options) {
      authChecks.push(options?.checkRevoked === true)
      const match = idToken.match(/^token-(.+?)(?:-(unverified|anon))?$/)
      if (!match) return undefined
      const kind = match[2]
      const id = match[1]!
      if (options?.checkRevoked && deleted.includes(id)) return undefined
      return {
        id,
        verified: !kind,
        anonymous: kind === 'anon',
        email: kind === 'anon' ? null : (emails[id] ?? `${id}@example.com`),
        name: kind === 'anon' ? null : id,
      }
    },
    async deleteUser(userId) {
      deleted.push(userId)
    },
    async userExists(userId) {
      return !deleted.includes(userId)
    },
  }
}
