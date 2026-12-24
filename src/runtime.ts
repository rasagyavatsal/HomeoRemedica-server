/** Build the production HomeoLM-1 chat service. */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

import { type Accounts, firebaseAccounts } from './accounts.ts'
import { type BillingService, type DodoEnvironment, firestoreBillingService } from './billing.ts'
import { PRO_PRICE_LABEL } from './contracts.ts'
import { ConfigurationError } from './errors.ts'
import {
  DEFAULT_EM_MAX_TOKENS,
  DEFAULT_EXECUTIVE_MODEL,
  DEFAULT_MEMORY_MODEL,
  MemoExecutiveEngine,
  buildOpenRouterExtraBody,
} from './homeolm.ts'
import { DEFAULT_OPENROUTER_BASE_URL, OpenAIChatClient, pingHealth } from './llm.ts'
import { ChatService } from './service.ts'

export interface Settings {
  openrouterApiKey: string | undefined
  executiveModel: string
  memoryUrl: string | undefined
  memoryApiKey: string | undefined
  memoryModel: string
  maxOutputTokens: number
  paraphrases: number
  budget: boolean
  /** Accounts are offered only when both Firebase settings are set. */
  firebaseProjectId: string | undefined
  firebaseApiKey: string | undefined
  firebaseAuthDomain: string | undefined
  /** Origins of web pages served elsewhere that may call the API. */
  webOrigins: string[]
  /** The oldest Android versionCode the API still serves; 0 serves every build. */
  minAndroidVersionCode: number
  /** Dodo Payments configuration; billing turns on once all three required values are set alongside Firebase. */
  dodoApiKey: string | undefined
  dodoWebhookSecret: string | undefined
  dodoProProductId: string | undefined
  dodoEnvironment: DodoEnvironment
  billingReturnUrl: string
  proPriceLabel: string
}

/**
 * Read settings from the process environment, then `.env.local`, then `.env`.
 * Empty values count as unset.
 */
export function loadSettings(
  env: Record<string, string | undefined> = process.env,
  directory: string = process.cwd(),
): Settings {
  const values: Record<string, string | undefined> = {
    ...readEnvFile(join(directory, '.env')),
    ...readEnvFile(join(directory, '.env.local')),
    ...env,
  }
  const value = (name: string) => values[name]?.trim() || undefined
  const maxOutputTokens = value('MEMO_MAX_OUTPUT_TOKENS') ?? String(DEFAULT_EM_MAX_TOKENS)
  if (!/^\d+$/.test(maxOutputTokens) || +maxOutputTokens < 1 || +maxOutputTokens > DEFAULT_EM_MAX_TOKENS) {
    throw new ConfigurationError(`MEMO_MAX_OUTPUT_TOKENS must be an integer from 1 to ${DEFAULT_EM_MAX_TOKENS}`)
  }
  const paraphrases = value('MEMO_PARAPHRASES') ?? '1'
  if (!/^[123]$/.test(paraphrases)) {
    throw new ConfigurationError('MEMO_PARAPHRASES must be 1, 2, or 3')
  }
  const minAndroidVersionCode = value('MIN_ANDROID_VERSION_CODE') ?? '0'
  if (!/^\d{1,10}$/.test(minAndroidVersionCode) || +minAndroidVersionCode > 2_100_000_000) {
    throw new ConfigurationError('MIN_ANDROID_VERSION_CODE must be an Android versionCode')
  }
  const budgetRaw = (value('MEMO_BUDGET') ?? '').toLowerCase()
  const dodoEnvRaw = (value('DODO_ENV') ?? 'test_mode').toLowerCase()
  if (dodoEnvRaw !== 'test_mode' && dodoEnvRaw !== 'live_mode') {
    throw new ConfigurationError('DODO_ENV must be "test_mode" or "live_mode"')
  }
  const billingReturnUrl = value('BILLING_RETURN_URL') ?? 'https://homeoremedica.com/billing'
  let parsedReturnUrl: URL
  try {
    parsedReturnUrl = new URL(billingReturnUrl)
  } catch {
    throw new ConfigurationError('BILLING_RETURN_URL must be an http or https URL')
  }
  if (parsedReturnUrl.protocol !== 'http:' && parsedReturnUrl.protocol !== 'https:') {
    throw new ConfigurationError('BILLING_RETURN_URL must be an http or https URL')
  }
  return {
    openrouterApiKey: value('OPENROUTER_API_KEY'),
    executiveModel: value('MEMO_EM_MODEL') ?? value('HOMEOLM_1_EM_MODEL') ?? DEFAULT_EXECUTIVE_MODEL,
    memoryUrl: value('MEMO_MEMORY_URL') ?? value('HOMEOLM_1_MEMORY_URL'),
    memoryApiKey: value('MEMO_MEMORY_API_KEY') ?? value('HOMEOLM_1_MEMORY_API_KEY'),
    memoryModel: value('MEMO_MEMORY_MODEL') ?? value('HOMEOLM_1_MEMORY_MODEL') ?? DEFAULT_MEMORY_MODEL,
    maxOutputTokens: Number(maxOutputTokens),
    paraphrases: Number(paraphrases),
    budget: budgetRaw === '1' || budgetRaw === 'true' || budgetRaw === 'yes',
    firebaseProjectId: value('FIREBASE_PROJECT_ID'),
    firebaseApiKey: value('FIREBASE_API_KEY'),
    firebaseAuthDomain: value('FIREBASE_AUTH_DOMAIN'),
    webOrigins: (value('WEB_ORIGINS') ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    minAndroidVersionCode: Number(minAndroidVersionCode),
    dodoApiKey: value('DODO_API_KEY'),
    dodoWebhookSecret: value('DODO_WEBHOOK_SECRET'),
    dodoProProductId: value('DODO_PRO_PRODUCT_ID'),
    dodoEnvironment: dodoEnvRaw,
    billingReturnUrl,
    proPriceLabel: value('PRO_PRICE_LABEL') ?? PRO_PRICE_LABEL,
  }
}

function readEnvFile(path: string): Record<string, string> {
  let content: string
  try {
    content = readFileSync(path, 'utf8')
  } catch {
    return {}
  }
  return parseEnv(content) as Record<string, string>
}

export async function buildService(settings: Settings): Promise<ChatService> {
  if (!settings.memoryUrl) {
    throw new ConfigurationError('a Memory Model URL is required; set MEMO_MEMORY_URL in the environment or .env')
  }
  let parsedMemoryUrl: URL
  try {
    parsedMemoryUrl = new URL(settings.memoryUrl)
  } catch {
    throw new ConfigurationError('MEMO_MEMORY_URL must be an http or https URL')
  }
  if ((parsedMemoryUrl.protocol !== 'http:' && parsedMemoryUrl.protocol !== 'https:') || !parsedMemoryUrl.hostname) {
    throw new ConfigurationError('MEMO_MEMORY_URL must be an http or https URL')
  }
  const emClient = new OpenAIChatClient({
    baseUrl: DEFAULT_OPENROUTER_BASE_URL,
    model: settings.executiveModel,
    apiKey: settings.openrouterApiKey,
    requireApiKey: true,
    apiKeyEnvName: 'OPENROUTER_API_KEY',
    label: 'OpenRouter',
    maxConcurrent: 4,
    maxAttempts: 6,
    defaultExtraBody: buildOpenRouterExtraBody(settings.executiveModel, { budget: settings.budget }),
  })
  const memClient = new OpenAIChatClient({
    baseUrl: settings.memoryUrl,
    model: settings.memoryModel,
    apiKey: settings.memoryApiKey,
    label: 'Memory Model',
    timeoutMs: 180_000,
    maxConcurrent: 8,
    maxAttempts: 6,
  })
  const engine = new MemoExecutiveEngine(emClient, memClient, {
    emMaxTokens: settings.maxOutputTokens,
    paraphrases: settings.paraphrases,
    warmup: (signal) => pingHealth(settings.memoryUrl!, { apiKey: settings.memoryApiKey, signal }),
  })
  return new ChatService({
    engine,
    getUsage: () => ({ em: emClient.usage.summary(), mem: memClient.usage.summary() }),
  })
}

/** Sign-in and saved chats, or null when Firebase is not configured. */
export function loadAccounts(settings: Settings): Accounts | null {
  const { firebaseProjectId: projectId, firebaseApiKey: apiKey } = settings
  if (!projectId || !apiKey) return null
  return firebaseAccounts({ apiKey, projectId, authDomain: settings.firebaseAuthDomain ?? `${projectId}.firebaseapp.com` })
}

/** Dodo Payments billing and Firestore quota tracking, or null until Firebase and Dodo settings are configured. */
export function loadBilling(settings: Settings): BillingService | null {
  const { firebaseProjectId: projectId, firebaseApiKey, dodoApiKey, dodoWebhookSecret, dodoProProductId } = settings
  if (!projectId || !firebaseApiKey || !dodoApiKey || !dodoWebhookSecret || !dodoProProductId) return null
  return firestoreBillingService(projectId, {
    apiKey: dodoApiKey,
    webhookSecret: dodoWebhookSecret,
    proProductId: dodoProProductId,
    environment: settings.dodoEnvironment,
    returnUrl: settings.billingReturnUrl,
    priceLabel: settings.proPriceLabel,
  })
}
