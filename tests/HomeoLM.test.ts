import { describe, expect, it } from 'vitest'

import { BOOKS, detectBooksCited, extractRemediesFromText } from '../src/books.ts'
import {
  MemoExecutiveEngine,
  buildFinalSynthesisMarkdownPrompt,
  buildOpenRouterExtraBody,
  buildStage1GroundingPrompt,
  classifyQuery,
  compactionPrompt,
  computeCandidateIdkStreaks,
  computeDeadEnds,
  createSessionState,
  isIdk,
  parseStreamedSynthesis,
  pickBestCandidates,
} from '../src/HomeoLM.ts'
import { extractJson, type ChatMessage, type ModelClient } from '../src/llm.ts'

class ScriptedModel implements ModelClient {
  readonly model: string
  readonly calls: ChatMessage[][] = []
  readonly #jsonQueue: unknown[]
  readonly #textQueue: string[]

  constructor(model: string, { json = [], text = [] }: { json?: unknown[]; text?: string[] }) {
    this.model = model
    this.#jsonQueue = [...json]
    this.#textQueue = [...text]
  }

  async chat(messages: readonly ChatMessage[]): Promise<string> {
    this.calls.push([...messages])
    const next = this.#textQueue.shift()
    if (next === undefined) throw new Error(`unexpected chat call on ${this.model}`)
    return next
  }

  async chatJson(messages: readonly ChatMessage[]): Promise<unknown> {
    this.calls.push([...messages])
    const next = this.#jsonQueue.shift()
    if (next === undefined) throw new Error(`unexpected chatJson call on ${this.model}`)
    return next
  }

  async chatStream(messages: readonly ChatMessage[], options?: { onToken?: ((chunk: string) => void) | undefined }): Promise<string> {
    const text = await this.chat(messages)
    options?.onToken?.(text)
    return text
  }
}

describe('books and text helpers', () => {
  it('lists the five classical HomeoLM-1 texts', () => {
    expect(BOOKS.map((book) => book.bookId)).toEqual([
      'allen_keynotes',
      'boenninghausen_tpb',
      'boericke_mm',
      'boger_synoptic',
      'kent_repertory',
    ])
  })

  it('detects cited books and canonical remedy names', () => {
    expect(detectBooksCited("Kent's Repertory and Allen's Keynotes agree.")).toEqual([
      "Allen's Keynotes and Characteristics",
      "Kent's Repertory of the Homoeopathic Materia Medica",
    ])
    expect(extractRemediesFromText('Compare Arsenicum album with Pulsatilla nigricans and arsenicum album.')).toEqual([
      'Arsenicum album',
      'Pulsatilla nigricans',
    ])
    expect(detectBooksCited('A challenging, fallen case from Kentucky with generic keynotes and repertory rubrics.')).toEqual([])
    expect(detectBooksCited("Boenninghausen's repertory lists this.")).toEqual(["Boenninghausen's Therapeutic Pocket Book"])
    expect(extractRemediesFromText('Bryónia alba and Rhus-toxicodendron')).toEqual(['Bryonia alba', 'Rhus toxicodendron'])
    expect(extractRemediesFromText('Compare Bryonia, Calc carb, and Rhus tox.')).toEqual([
      'Bryonia alba',
      'Calcarea carbonica',
      'Rhus toxicodendron',
    ])
    expect(extractRemediesFromText('Tell me about Calcarea phosphorica')).toEqual(['Calcarea phosphorica'])
  })

  it('parses fenced and prose-wrapped JSON', () => {
    expect(extractJson('```json\n{"a": 1}\n```')).toEqual({ a: 1 })
    expect(extractJson('Result: {"b": [2, 3]} done')).toEqual({ b: [2, 3] })
    expect(extractJson('Note {x}: {"answer": "ok"}')).toEqual({ answer: 'ok' })
    expect(extractJson('{"answer": "ok"} trailing {note}')).toEqual({ answer: 'ok' })
    expect(() => extractJson('not json at all')).toThrow()
  })

  it('classifies queries and parses streamed synthesis sections', () => {
    expect(classifyQuery('Arsenicum album', createSessionState())).toBe('remedy_query')
    expect(classifyQuery('Petroleum', createSessionState())).toBe('remedy_query')
    expect(classifyQuery('Tell me about Petroleum', createSessionState())).toBe('remedy_query')
    expect(classifyQuery('He spilled petroleum on his hands and got itching', createSessionState())).toBe('couple_symptoms')
    expect(classifyQuery('Spilled borax in the kitchen', createSessionState())).toBe('single_symptom')
    expect(classifyQuery('thirst', createSessionState())).toBe('single_symptom')
    expect(classifyQuery('thirst, chill, and restlessness', createSessionState())).toBe('couple_symptoms')
    expect(classifyQuery('more details', createSessionState([{ role: 'user', content: 'hi' }]))).toBe('followup_reply')

    const parsed = parseStreamedSynthesis(
      "Summary prose.\n\n## Cross-Book Deductions\n- Books agree\n\n## Follow-Up Questions\n- Is the patient chilly?",
    )
    expect(parsed).toEqual({
      answer: 'Summary prose.',
      deductions: ['Books agree'],
      followUps: ['Is the patient chilly?'],
    })

    const withMidHeading = parseStreamedSynthesis(
      'Intro.\n\n## Cross-Book Deductions\n- Point A\n\n## Differential\nKeep this section.\n\n```md\n## Follow-Up Questions\n- Ignored\n```',
    )
    expect(withMidHeading).toEqual({
      answer: 'Intro.\n\n## Differential\nKeep this section.\n\n```md\n## Follow-Up Questions\n- Ignored\n```',
      deductions: ['Point A'],
      followUps: [],
    })
  })

  it('preserves streamed markdown sections in the final answer', async () => {
    const streamedMarkdown =
      'Bryonia is worse from motion.\n\n## Cross-Book Deductions\n- Allen and Boericke agree.\n\n## Follow-Up Questions\n- Thirsty?'
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [{ query_type: 'single_symptom', grounding_questions: [{ question: 'q' }] }],
      text: [streamedMarkdown],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', { text: ["I don't know."] })
    const tokens: string[] = []

    const result = await new MemoExecutiveEngine(em, mem).answer('motion', createSessionState(), {
      mode: 'fast',
      onToken: (chunk) => tokens.push(chunk),
    })

    expect(tokens.join('')).toBe(streamedMarkdown)
    expect(result.answer).toBe(streamedMarkdown)
    expect(result.crossBookDeductions).toEqual(['Allen and Boericke agree.'])
    expect(result.followUpQuestions).toEqual(['Thirsty?'])
  })

  it('computes dead ends, IDK streaks, and top candidates', () => {
    const history = [
      {
        round: 0,
        phase: 'entity_pinning' as const,
        sub_questions_raw: [{ question: 'q1', targets_candidate: 'Bryonia' }],
        mem_responses: [{ question: 'q1', answer: "I don't know." }],
      },
      {
        round: 1,
        phase: 'entity_pinning' as const,
        sub_questions_raw: [{ question: 'q1', targets_candidate: 'Bryonia' }],
        mem_responses: [{ question: 'q1', answer: 'I do not know.' }],
      },
    ]
    expect(isIdk("I don't know.")).toBe(true)
    expect(computeDeadEnds(history, 2)).toEqual(['q1'])
    expect(computeCandidateIdkStreaks(history).get('Bryonia')).toBe(2)
    expect(
      pickBestCandidates([
        { name: 'Sepia', rank: 2 },
        { name: 'Bryonia', rank: 1 },
        { name: 'Arsenicum album', rank: 1 },
      ]),
    ).toEqual({
      primary: 'Bryonia',
      top: ['Bryonia', 'Arsenicum album', 'Sepia'],
      ambiguous: true,
    })
  })

  it('routes OpenRouter for latency by default and price in budget mode', () => {
    expect(buildOpenRouterExtraBody('google/gemma-4-26b-a4b-it')).toEqual({
      reasoning: { effort: 'none' },
      provider: { sort: 'latency', allow_fallbacks: true },
    })
    expect(buildOpenRouterExtraBody('google/gemma-4-26b-a4b-it', { budget: true })).toMatchObject({
      reasoning: { effort: 'none' },
      provider: { max_price: { prompt: 0.08, completion: 0.27 } },
    })
  })

  it('includes compacted summary in stage 1 grounding prompt', () => {
    const state = createSessionState([{ role: 'user', content: 'Follow-up?' }], 'Earlier case about Arsenicum.')
    const prompt = buildStage1GroundingPrompt('worse after midnight', state)
    expect(prompt).toContain('EARLIER SUMMARY: Earlier case about Arsenicum.')
    expect(prompt).toContain('USER: Follow-up?')
  })
})

describe('MemoExecutiveEngine', () => {
  it('runs fast unified refinement mode, caches MEM questions, and streams synthesis', async () => {
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        {
          query_type: 'remedy_query',
          explicit_remedies: ['Arsenicum album'],
          atomic_clues: ['restlessness', 'midnight aggravation'],
          grounding_questions: [{ question: "What does Allen's Keynotes say about Arsenicum album?" }],
        },
        {
          new_facts: [{ entity: 'Arsenicum album', book: "Allen's Keynotes", fact: 'Midnight aggravation' }],
          candidate_entities: [{ name: 'Arsenicum album', rank: 1 }],
          decision: 'continue',
          sub_questions: [
            { question: "What does Allen's Keynotes say about Arsenicum album?" },
            { question: "What does Kent's Repertory record for midnight restlessness?" },
          ],
        },
      ],
      text: ["Allen's Keynotes and Kent's Repertory both highlight midnight restlessness for Arsenicum album."],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', {
      text: [
        'Allen notes great anguish and restlessness worse after midnight.',
        "Kent's Repertory lists Arsenicum album in grade 3 for restlessness after midnight.",
      ],
    })
    const progress: string[] = []
    const tokens: string[] = []
    let warmed = 0

    const result = await new MemoExecutiveEngine(em, mem, { warmup: async () => (++warmed, true) }).answer(
      'Arsenicum album midnight restlessness',
      createSessionState(),
      {
        mode: 'fast',
        onProgress: (stage) => progress.push(stage),
        onToken: (token) => tokens.push(token),
      },
    )

    expect(warmed).toBe(1)
    expect(mem.calls).toHaveLength(2) // duplicate grounding question served from cache
    expect(progress).toEqual([
      'Grounding query…',
      'Consulting classical books…',
      'Refining differential & books…',
      'Cross-checking books…',
      'Synthesizing answer…',
    ])
    expect(tokens.join('')).toBe(result.answer)
    expect(result.booksCited).toEqual([
      "Allen's Keynotes and Characteristics",
      "Kent's Repertory of the Homoeopathic Materia Medica",
    ])
    expect(result.trace.rounds).toHaveLength(2)
  })

  it('skips refinement in fast mode when grounding returns only IDKs', async () => {
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        {
          query_type: 'single_symptom',
          explicit_remedies: [],
          atomic_clues: ['troponin cutoff'],
          grounding_questions: [{ question: 'What is the modern troponin cutoff?' }],
        },
      ],
      text: ['The historical books do not record modern laboratory cutoffs.'],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', { text: ["I don't know."] })

    const result = await new MemoExecutiveEngine(em, mem).answer('Modern troponin cutoff', createSessionState(), {
      mode: 'fast',
      onToken: () => {},
    })

    expect(em.calls).toHaveLength(2) // Stage 1 + final synthesis only
    expect(result.trace.rounds).toHaveLength(1)
    expect(result.answer).toContain('do not record')
  })

  it('runs deep multi-round entity pinning and cross-book answer seeking', async () => {
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        {
          query_type: 'case_history',
          explicit_remedies: [],
          atomic_clues: ['irritable', 'chilly'],
          grounding_questions: [{ question: 'Which remedies are irritable and chilly?' }],
        },
        {
          new_facts: [{ entity: 'Nux vomica', book: "Allen's Keynotes", fact: 'Irritable and chilly' }],
          candidate_entities: [{ name: 'Nux vomica', rank: 1 }],
          entity_confirmed: false,
          decision: 'continue',
          sub_questions: [{ question: 'Does Nux vomica wake at 3 a.m.?', targets_candidate: 'Nux vomica' }],
        },
        {
          new_facts: [],
          candidate_entities: [{ name: 'Nux vomica', rank: 1 }],
          entity_confirmed: true,
          decision: 'exhaust',
          sub_questions: [],
        },
        {
          new_facts: [],
          entity_pivot: null,
          decision: 'continue',
          sub_questions: [{ question: "What does Boericke's Materia Medica note for Nux vomica?" }],
        },
        {
          new_facts: [{ entity: 'Nux vomica', book: "Boericke's Materia Medica", fact: 'Oversensitive' }],
          entity_pivot: null,
          decision: 'answer',
          sub_questions: [],
        },
      ],
      text: ["Allen's Keynotes and Boericke's Materia Medica point to Nux vomica."],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', {
      text: ['Nux vomica is irritable and chilly.', 'Yes, wakes around 3 a.m.', 'Boericke notes oversensitivity.'],
    })
    const progress: string[] = []

    const result = await new MemoExecutiveEngine(em, mem).answer('Irritable, chilly patient', createSessionState(), {
      mode: 'deep',
      onProgress: (stage) => progress.push(stage),
      onToken: () => {},
    })

    expect(progress).toEqual([
      'Grounding query…',
      'Consulting classical books…',
      'Narrowing differential…',
      'Narrowing differential (round 2)…',
      'Cross-checking books…',
      'Cross-checking books (round 2)…',
      'Synthesizing answer…',
    ])
    expect(result.trace.rounds.map((round) => round.phase)).toEqual(['grounding', 'entity_pinning', 'answer_seeking'])
    expect(result.candidateRemedies).toEqual(['Nux vomica'])
  })

  it('aborts promptly while waiting for warmup and skips repeat warmup inside TTL', async () => {
    let warmCalls = 0
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        { query_type: 'single_symptom', grounding_questions: [{ question: 'q1' }] },
        { query_type: 'single_symptom', grounding_questions: [{ question: 'q2' }] },
      ],
      text: ['First.', 'Second.'],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', { text: ["I don't know.", "I don't know."] })
    const engine = new MemoExecutiveEngine(em, mem, {
      warmup: async () => {
        warmCalls++
        return true
      },
      warmupTtlMs: 60_000,
    })

    await engine.answer('first', createSessionState(), { mode: 'fast', onToken: () => {} })
    await engine.answer('second', createSessionState(), { mode: 'fast', onToken: () => {} })
    expect(warmCalls).toBe(1)

    const controller = new AbortController()
    const slowEngine = new MemoExecutiveEngine(
      new ScriptedModel('google/gemma-4-26b-a4b-it', {
        json: [{ query_type: 'single_symptom', grounding_questions: [{ question: 'q' }] }],
      }),
      new ScriptedModel('gemma-3-1b-it', { text: [] }),
      {
        warmup: () => new Promise<boolean>(() => {}),
      },
    )
    const started = Date.now()
    setTimeout(() => controller.abort(), 20)
    await expect(
      slowEngine.answer('cough', createSessionState(), { mode: 'fast', signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(Date.now() - started).toBeLessThan(1_000)
  })

  it('ignores null fields, string "false" confirmation, and empty fact/candidate overwrites', async () => {
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        {
          query_type: null,
          explicit_remedies: [null, ''],
          atomic_clues: [null, 'thirst'],
          grounding_questions: [{ question: null }, { question: 'Valid Q?' }],
        },
        {
          known_facts: [{ entity: 'Bryonia alba', book: 'Allen', fact: 'Dry cough' }],
          candidate_entities: [{ name: 'Bryonia alba', rank: 1 }],
          entity_confirmed: 'false',
          decision: 'continue',
          sub_questions: [{ question: 'Follow Q?' }],
        },
        {
          known_facts: [],
          candidate_entities: [],
          entity_confirmed: 'false',
          decision: 'exhaust',
          sub_questions: [],
        },
        { decision: 'answer', new_facts: [{ entity: null, book: null, fact: 'Extra fact' }] },
        { answer: 'Grounded answer.', cross_book_deductions: [null], follow_up_questions: [null] },
      ],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', { text: ['Fact 1.', 'Fact 2.'] })

    const result = await new MemoExecutiveEngine(em, mem).answer('dry cough', createSessionState(), { mode: 'deep' })

    expect(result.answer).toBe('Grounded answer.')
    expect(result.candidateRemedies).toEqual(['Bryonia alba'])
    expect(result.trace.knownFacts).toEqual([
      { entity: 'Bryonia alba', book: 'Allen', fact: 'Dry cough' },
      { entity: '', book: '', fact: 'Extra fact' },
    ])
    expect(result.trace.accumulatedClues).toEqual(['thirst'])
    expect(result.trace.rounds.map((r) => r.phase)).toEqual(['grounding', 'entity_pinning'])
    expect(mem.calls).toHaveLength(2)
  })

  it('caps MEM batch fan-out, skips caching empty MEM replies, and rejects empty synthesis answers', async () => {
    const manyQs = Array.from({ length: 20 }, (_, i) => ({ question: `Q${i}?` }))
    const em = new ScriptedModel('google/gemma-4-26b-a4b-it', {
      json: [
        { query_type: 'single_symptom', grounding_questions: manyQs },
        { answer: '   ' },
      ],
    })
    const mem = new ScriptedModel('gemma-3-1b-it', { text: Array(6).fill('   ') })
    const state = createSessionState()

    await expect(new MemoExecutiveEngine(em, mem).answer('cough', state, { mode: 'fast' })).rejects.toThrow(/empty response/)
    expect(mem.calls).toHaveLength(6)
    expect(state.memCache.size).toBe(0)
  })

  it('preserves summary when compactionPrompt drops older turns to fit maxChars', () => {
    const prompt = compactionPrompt(
      {
        history: [
          { role: 'user', content: 'A'.repeat(400) },
          { role: 'assistant', content: 'B'.repeat(400) },
          { role: 'user', content: 'LATEST_Q' },
        ],
        summary: 'KEEP_SUMMARY',
      },
      300,
    )
    expect(prompt).toContain('<summary>KEEP_SUMMARY</summary>')
    expect(prompt).toContain('LATEST_Q')
    expect(prompt).not.toContain('AAAA')
  })

  it('omits round banners and instructs clean prose in final synthesis prompts', () => {
    const prompt = buildFinalSynthesisMarkdownPrompt(
      'Headache worse from motion',
      'single_symptom',
      createSessionState(),
      ['Bryonia'],
      [
        {
          round: 0,
          phase: 'grounding',
          sub_questions_raw: [{ question: 'Headache worse from motion?' }],
          mem_responses: [{ question: 'Headache worse from motion?', answer: 'Bryonia is aggravated by motion.' }],
        },
        {
          round: 1,
          phase: 'refinement',
          sub_questions_raw: [{ question: 'Thirst of Bryonia?' }],
          mem_responses: [{ question: 'Thirst of Bryonia?', answer: 'Great thirst.' }],
        },
      ],
    )
    expect(prompt).not.toContain('--- Round 0')
    expect(prompt).not.toContain('--- Round 1')
    expect(prompt).not.toContain('Retrieved Reference Notes')
    expect(prompt).toContain('Classical Book Findings:')
    expect(prompt).toContain('blank line after every heading')
    expect(prompt).toContain('Q: Headache worse from motion?')
    expect(prompt).toContain('A: Bryonia is aggravated by motion.')
    expect(prompt).toContain('NEVER emit horizontal rules')
    expect(prompt).toContain('historical homoeopathic materia medica and repertory reference assistant')
    expect(prompt).not.toMatch(/\bpractitioner\b/i)
    expect(prompt).not.toMatch(/\bclinical(?:ly)?\b/i)
  })

  it('coalesces concurrent warm() calls and keeps warmup alive if one caller aborts', async () => {
    let calls = 0
    let resolveWarm!: (value: boolean) => void
    const engine = new MemoExecutiveEngine(
      { model: 'em', chat: async () => '', chatJson: async () => ({}) },
      { model: 'mem', chat: async () => '', chatJson: async () => ({}) },
      {
        warmup: () => {
          calls++
          return new Promise<boolean>((resolve) => {
            resolveWarm = resolve
          })
        },
        warmupTtlMs: 60_000,
      },
    )
    const controller = new AbortController()
    const first = engine.warm(controller.signal)
    const second = engine.warm()
    controller.abort()

    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    resolveWarm(true)
    expect(await second).toBe(true)
    expect(await engine.warm()).toBe(true)
    expect(calls).toBe(1)
  })
})
