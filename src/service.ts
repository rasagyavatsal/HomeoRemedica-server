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
          const clipped = piece.slice(0, MAX_GENERATED_ANSWER_CHARS - streamed)
          streamed += clipped.length
          if (clipped) onText(clipped)
        }),
      signal,
    })

    let answer = result.answer.trim()
    if (answer.length > MAX_GENERATED_ANSWER_CHARS) {
      answer = `${answer.slice(0, MAX_GENERATED_ANSWER_CHARS).trimEnd()}…`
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
    let condensed = (await this.#engine.compact(older, { signal })).trim()
    if (condensed.length > MAX_TURN_CHARS) condensed = `${condensed.slice(0, MAX_TURN_CHARS - 1).trimEnd()}…`
    return { summary: condensed, history: history.slice(-KEPT_TURNS) }
  }
}
