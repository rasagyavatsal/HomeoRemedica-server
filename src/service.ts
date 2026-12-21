import { createHash } from 'node:crypto'

import {
  CORPUS_VERSION,
  type ChatOptions,
  type ChatRequest,
  type ChatResponse,
  type ChatTurn,
  type CompactRequest,
  type CompactResponse,
  KEPT_TURNS,
  MAX_GENERATED_ANSWER_CHARS,
  MAX_TURN_CHARS,
} from './contracts.ts'
import { advanceHistory, shouldCompact } from './conversation.ts'
import { type MemoAnswer, type SessionMemory, type SessionState, createSessionState } from './homoeolm.ts'
import type { UsageSummary } from './llm.ts'

export interface EngineUsageSnapshot {
  em: UsageSummary
  mem: UsageSummary
}

export interface HomoeoLMEngine {
  readonly modelName: string
  warm?(signal?: AbortSignal): Promise<boolean>
  answer(
    query: string,
    state: ReturnType<typeof createSessionState>,
    options?: {
      mode?: ChatRequest['mode'] | undefined
      onProgress?: ((stage: string) => void) | undefined
      onToken?: ((chunk: string) => void) | undefined
      signal?: AbortSignal | undefined
    },
  ): Promise<MemoAnswer>
  compact(request: CompactRequest, options?: { signal?: AbortSignal | undefined }): Promise<string>
}

const DEFAULT_MAX_SESSIONS = 200
const DEFAULT_SESSION_TTL_MS = 30 * 60_000
const MAX_CLUES = 60
const MAX_KNOWN_FACTS = 80
const MAX_CANDIDATES = 12
const MAX_CONFIRMED_REMEDIES = 8
const MAX_MEM_CACHE_ENTRIES = 64

interface CachedSession {
  savedAt: number
  memory: SessionMemory
}

function sessionKey(summary: string | undefined, history: readonly ChatTurn[]): string {
  return createHash('sha256').update(JSON.stringify([summary ?? '', history])).digest('hex')
}

function snapshotMemory(state: SessionState): SessionMemory {
  const entries = [...state.memCache.entries()]
  return {
    accumulatedClues: state.accumulatedClues.slice(-MAX_CLUES),
    knownFacts: state.knownFacts.slice(-MAX_KNOWN_FACTS).map((fact) => ({ ...fact })),
    candidateEntities: state.candidateEntities.slice(0, MAX_CANDIDATES).map((candidate) => ({
      ...candidate,
      ...(candidate.supporting_clues ? { supporting_clues: [...candidate.supporting_clues] } : {}),
    })),
    confirmedRemedies: state.confirmedRemedies.slice(0, MAX_CONFIRMED_REMEDIES),
    memCache: new Map(entries.slice(-MAX_MEM_CACHE_ENTRIES)),
  }
}

function usageDelta(before: UsageSummary, after: UsageSummary): UsageSummary {
  return {
    requests: after.requests - before.requests,
    failures: after.failures - before.failures,
    promptTokens: after.promptTokens - before.promptTokens,
    completionTokens: after.completionTokens - before.completionTokens,
    cachedTokens: after.cachedTokens - before.cachedTokens,
  }
}

/** Truncate text to at most `maxChars` UTF-16 code units without splitting surrogate pairs. */
export function truncateWithEllipsis(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  let end = Math.max(0, maxChars - 1)
  if (end > 0) {
    const code = text.charCodeAt(end - 1)
    if (code >= 0xd800 && code <= 0xdbff) end--
  }
  return `${text.slice(0, end).trimEnd()}…`
}

/** Own the HomoeoLM-1 chat, compaction, warmup, and bounded multi-turn session-state cache. */
export class ChatService {
  readonly #engine: HomoeoLMEngine
  readonly #getUsage: (() => EngineUsageSnapshot) | undefined
  readonly #sessions = new Map<string, CachedSession>()
  readonly #maxSessions: number
  readonly #sessionTtlMs: number

  constructor({
    engine,
    getUsage,
    maxSessions = DEFAULT_MAX_SESSIONS,
    sessionTtlMs = DEFAULT_SESSION_TTL_MS,
  }: {
    engine: HomoeoLMEngine
    getUsage?: (() => EngineUsageSnapshot) | undefined
    maxSessions?: number
    sessionTtlMs?: number
  }) {
    this.#engine = engine
    this.#getUsage = getUsage
    this.#maxSessions = Math.max(0, maxSessions)
    this.#sessionTtlMs = sessionTtlMs
  }

  get modelName(): string {
    return this.#engine.modelName
  }

  async warmup({ signal }: { signal?: AbortSignal } = {}): Promise<boolean> {
    if (typeof this.#engine.warm !== 'function') return false
    return this.#engine.warm(signal)
  }

  #takeSession(summary: string | undefined, history: readonly ChatTurn[]): SessionMemory | undefined {
    if (!history.length && !summary) return undefined
    const key = sessionKey(summary, history)
    const entry = this.#sessions.get(key)
    if (!entry) return undefined
    if (Date.now() - entry.savedAt > this.#sessionTtlMs) {
      this.#sessions.delete(key)
      return undefined
    }
    // Refresh recency for LRU eviction.
    this.#sessions.delete(key)
    this.#sessions.set(key, entry)
    return entry.memory
  }

  #saveSession(summary: string | undefined, history: readonly ChatTurn[], state: SessionState): void {
    if (!this.#maxSessions || !history.length) return
    const key = sessionKey(summary, history)
    this.#sessions.delete(key)
    this.#sessions.set(key, { savedAt: Date.now(), memory: snapshotMemory(state) })
    while (this.#sessions.size > this.#maxSessions) {
      const oldest = this.#sessions.keys().next().value
      if (oldest === undefined) break
      this.#sessions.delete(oldest)
    }
  }

  async chat(request: ChatRequest, { onProgress, onSources, onText, signal }: ChatOptions = {}): Promise<ChatResponse> {
    const startedAt = Date.now()
    const usageBefore = this.#getUsage?.()
    const priorMemory = this.#takeSession(request.summary, request.history)
    const compacted = shouldCompact(request) ? await this.compact(request, { signal }) : undefined
    const baseHistory = compacted ? compacted.history : request.history
    const baseSummary = compacted ? compacted.summary : request.summary
    const state = createSessionState(baseHistory, baseSummary, priorMemory)
    onSources?.([])

    let streamed = 0
    const result = await this.#engine.answer(request.message, state, {
      mode: request.mode,
      onProgress,
      onToken:
        onText &&
        ((piece) => {
          const remaining = MAX_GENERATED_ANSWER_CHARS - streamed
          if (remaining <= 0) return
          let take = Math.min(piece.length, remaining)
          if (take < piece.length && take > 0) {
            const code = piece.charCodeAt(take - 1)
            if (code >= 0xd800 && code <= 0xdbff) take--
          }
          const clipped = piece.slice(0, take)
          streamed += clipped.length
          if (clipped) onText(clipped)
        }),
      signal,
    })

    const answer = truncateWithEllipsis(result.answer.trim(), MAX_GENERATED_ANSWER_CHARS)
    if (answer) {
      const nextHistory = advanceHistory(baseHistory, request.message, answer, baseSummary)
      this.#saveSession(baseSummary, nextHistory, state)
    }

    if (usageBefore && this.#getUsage) {
      const usageAfter = this.#getUsage()
      console.info(
        JSON.stringify({
          event: 'homoeolm_chat',
          mode: request.mode,
          elapsedMs: Date.now() - startedAt,
          booksCited: result.booksCited.length,
          em: usageDelta(usageBefore.em, usageAfter.em),
          mem: usageDelta(usageBefore.mem, usageAfter.mem),
        }),
      )
    }

    return {
      answer,
      corpusVersion: CORPUS_VERSION,
      model: this.#engine.modelName,
      sources: [],
      ...(compacted && { compacted }),
    }
  }

  /** Condense all but the latest exchange, and any earlier summary, into a new summary. */
  async compact({ history, summary }: CompactRequest, { signal }: { signal?: AbortSignal } = {}): Promise<CompactResponse> {
    const older = { history: history.slice(0, -KEPT_TURNS), summary }
    const condensed = truncateWithEllipsis((await this.#engine.compact(older, { signal })).trim(), MAX_TURN_CHARS)
    return { summary: condensed, history: history.slice(-KEPT_TURNS) }
  }
}
