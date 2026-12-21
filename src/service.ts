import {
  CORPUS_VERSION,
  type ChatOptions,
  type ChatRequest,
  type ChatResponse,
  type CompactRequest,
  type CompactResponse,
  KEPT_TURNS,
  MAX_GENERATED_ANSWER_CHARS,
  MAX_TURN_CHARS,
} from './contracts.ts'
import { shouldCompact } from './conversation.ts'
import { type MemoAnswer, createSessionState } from './homoeolm.ts'

export interface HomoeoLMEngine {
  readonly modelName: string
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

/** Own the stateless per-request HomoeoLM-1 chat and compaction sequence. */
export class ChatService {
  readonly #engine: HomoeoLMEngine

  constructor({ engine }: { engine: HomoeoLMEngine }) {
    this.#engine = engine
  }

  get modelName(): string {
    return this.#engine.modelName
  }

  async chat(request: ChatRequest, { onProgress, onSources, onText, signal }: ChatOptions = {}): Promise<ChatResponse> {
    const compacted = shouldCompact(request) ? await this.compact(request, { signal }) : undefined
    const state = createSessionState(
      compacted ? compacted.history : request.history,
      compacted ? compacted.summary : request.summary,
    )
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
