/**
 * The API as the end-to-end tests drive it: the real API, with scripted answers in place of the
 * providers and accounts in the Firebase emulators. The web app's tests call it from their own page.
 */

import { setTimeout as sleep } from 'node:timers/promises'

import { serve } from '@hono/node-server'

import { firebaseAccounts } from '../src/accounts.ts'
import { type ChatHandler, createApp } from '../src/app.ts'
import { type DodoEnvironment, firestoreBillingService } from '../src/billing.ts'
import {
  type ChatOptions,
  type ChatRequest,
  type ChatResponse,
  type CompactRequest,
  type CompactResponse,
  PRO_PRICE_LABEL,
} from '../src/contracts.ts'
import { shouldCompact } from '../src/conversation.ts'
import { ProviderTimeoutError } from '../src/errors.ts'
import { RateLimiter } from '../src/rate-limit.ts'
import {
  API_KEY,
  AUTH_EMULATOR,
  CHAT_LIMIT,
  E2E_PORT,
  FAIL_ONCE,
  FIRESTORE_EMULATOR,
  PROJECT_ID,
  SLOW,
  SOURCES,
  SUMMARY_PREFIX,
  WEB_E2E_URL,
  answerTo,
} from './scenario.ts'

// firebase-admin reads these to talk to the emulators instead of Google.
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= AUTH_EMULATOR
process.env.FIRESTORE_EMULATOR_HOST ??= FIRESTORE_EMULATOR

/** Answers from `scenario.ts`, streamed a word at a time like the providers'. */
class ScriptedChat implements ChatHandler {
  readonly #failed = new Set<string>()

  async chat(request: ChatRequest, { onProgress, onSources, onText, signal }: ChatOptions = {}): Promise<ChatResponse> {
    const { message, history, mode } = request
    const compacted = shouldCompact(request) ? await this.compact(request, { signal }) : undefined
    onProgress?.('Grounding query…')
    await sleep(50, undefined, { signal })
    if (message.includes(FAIL_ONCE) && !this.#failed.has(message)) {
      this.#failed.add(message)
      throw new ProviderTimeoutError('scripted timeout')
    }
    onProgress?.(mode === 'deep' ? 'Narrowing differential…' : 'Refining differential & books…')
    onSources?.(SOURCES)
    onProgress?.('Synthesizing answer…')
    const answer = answerTo(message, history.findLast((turn) => turn.role === 'user')?.content, mode)
    const delay = message.includes(SLOW) ? 100 : 5
    for (const word of answer.split(/(?<= )/)) {
      await sleep(delay, undefined, { signal })
      onText?.(word)
    }
    return { answer, corpusVersion: 'HomeoLM-1', model: 'scripted', sources: SOURCES, ...(compacted && { compacted }) }
  }

  async compact({ history, summary }: CompactRequest, { signal }: { signal?: AbortSignal } = {}): Promise<CompactResponse> {
    await sleep(50, undefined, { signal })
    const questions = history.slice(0, -2).filter((turn) => turn.role === 'user')
    const added = `${SUMMARY_PREFIX} ${questions.map((turn) => turn.content).join(' ')}`.trim()
    return { summary: summary ? `${summary} ${added}`.trim() : added, history: history.slice(-2) }
  }
}

const service = new ScriptedChat()
const accounts = firebaseAccounts({
  apiKey: API_KEY,
  projectId: PROJECT_ID,
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  emulator: `http://${AUTH_EMULATOR}`,
})
const dodoApiKey = process.env.DODO_API_KEY?.trim()
const dodoWebhookSecret = process.env.DODO_WEBHOOK_SECRET?.trim()
const dodoProProductId = process.env.DODO_PRO_PRODUCT_ID?.trim()
const dodoEnvironment: DodoEnvironment = process.env.DODO_ENV?.trim() === 'live_mode' ? 'live_mode' : 'test_mode'
const billing =
  dodoApiKey && dodoWebhookSecret && dodoProProductId
    ? firestoreBillingService(PROJECT_ID, {
        apiKey: dodoApiKey,
        webhookSecret: dodoWebhookSecret,
        proProductId: dodoProProductId,
        environment: dodoEnvironment,
        returnUrl: process.env.BILLING_RETURN_URL?.trim() || 'http://127.0.0.1:5173/billing',
        priceLabel: process.env.PRO_PRICE_LABEL?.trim() || PRO_PRICE_LABEL,
      })
    : null
const app = createApp(
  {
    getService: async () => service,
    getAccounts: () => accounts,
    getBilling: () => billing,
    getWebOrigins: () => [WEB_E2E_URL, 'http://127.0.0.1:5000', 'http://127.0.0.1:5173'],
  },
  { rateLimiter: new RateLimiter([{ limit: CHAT_LIMIT, windowMs: 60_000 }]), totalRateLimiter: null },
)

const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: E2E_PORT }, (info) => {
  console.log(`HomeoRemedica e2e server: http://127.0.0.1:${info.port} (billing: ${billing ? 'enabled' : 'disabled'})`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => process.exit(0)))
}
