/** Dodo Payments billing, Firestore subscription entitlements, and monthly usage quotas. */

import { createHash } from 'node:crypto'

import DodoPayments from 'dodopayments'
import type { UnwrapWebhookEvent } from 'dodopayments/resources/webhooks/webhooks.js'
import { type App, getApps, initializeApp } from 'firebase-admin/app'
import { type Firestore, getFirestore } from 'firebase-admin/firestore'

import {
  type BillingPlan,
  type BillingStatus,
  type ChatMode,
  FREE_DEEP_LIMIT,
  FREE_FAST_LIMIT,
  PRO_DEEP_LIMIT,
  PRO_PRICE_LABEL,
  type SubscriptionStatus,
} from './contracts.ts'
import { ConfigurationError } from './errors.ts'

export type DodoEnvironment = 'test_mode' | 'live_mode'

export interface BillingConfig {
  apiKey: string
  webhookSecret: string
  proProductId: string
  environment: DodoEnvironment
  returnUrl: string
  priceLabel: string
}

export interface BillingRecord {
  plan: BillingPlan
  status: SubscriptionStatus
  customerId: string | null
  subscriptionId: string | null
  productId: string | null
  cancelAtPeriodEnd: boolean
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  lastEventAt: number
  updatedAt: number
}

export interface UsageCounts {
  fastUsed: number
  deepUsed: number
}

export interface BillingPeriod {
  key: string
  startIso: string
  endIso: string
}

export interface QuotaReservation {
  periodKey: string
  mode: ChatMode
  /** Hashed canonical email tracked alongside the UID for Free monthly quotas. */
  identityKey?: string | null
}

export type ReserveResult =
  | { allowed: true; reservation: QuotaReservation; status: BillingStatus }
  | { allowed: false; status: BillingStatus }

export interface BillingStore {
  getBilling(userId: string): Promise<BillingRecord | null>
  getUsage(userId: string, periodKey: string, identityKey?: string | null): Promise<UsageCounts>
  /** Reserve one unit of `mode` atomically if within the user's current period limit. */
  reserve(
    userId: string,
    mode: ChatMode,
    now: number,
    priceLabel: string,
    email?: string | null,
  ): Promise<ReserveResult>
  /** Release a reservation after a failed, timed-out, or aborted chat request. */
  release(userId: string, reservation: QuotaReservation): Promise<void>
  /** Record a customer mapping after checkout creation so later webhooks can locate the user. */
  linkCustomer(userId: string, customerId: string): Promise<void>
  /** Look up the Firebase uid previously linked to a Dodo customer id. */
  findUserByCustomer(customerId: string): Promise<string | null>
  /**
   * Apply a verified webhook event idempotently by `webhookId`, ignoring events older than
   * `lastEventAt`. Returns true when applied and false when skipped as duplicate or stale.
   */
  applyWebhook(
    webhookId: string,
    userId: string,
    eventAt: number,
    next: Omit<BillingRecord, 'lastEventAt' | 'updatedAt'>,
  ): Promise<boolean>
  /** Remove any customer lookup entries owned by a deleted user. */
  deleteCustomerLinks(userId: string): Promise<void>
}

export interface CheckoutInput {
  userId: string
  email: string
  name?: string | undefined
  productId: string
  returnUrl: string
}

export interface DodoClient {
  createCheckout(input: CheckoutInput): Promise<{ sessionId: string; checkoutUrl: string }>
  createPortal(customerId: string, returnUrl: string): Promise<{ portalUrl: string }>
  verifyWebhook(rawBody: string, headers: Record<string, string>): UnwrapWebhookEvent
}

export interface BillingService {
  readonly config: BillingConfig
  readonly store: BillingStore
  readonly dodo: DodoClient
}

export const EMPTY_BILLING_RECORD: BillingRecord = {
  plan: 'free',
  status: 'none',
  customerId: null,
  subscriptionId: null,
  productId: null,
  cancelAtPeriodEnd: false,
  currentPeriodStart: null,
  currentPeriodEnd: null,
  lastEventAt: 0,
  updatedAt: 0,
}

const VALID_STATUSES = new Set<SubscriptionStatus>([
  'none',
  'pending',
  'active',
  'on_hold',
  'paused',
  'cancelled',
  'failed',
  'expired',
  'past_due',
])

/**
 * Normalize an email address so case changes, `+tag` subaddresses, and Gmail dot/googlemail
 * variants map to the same quota identity.
 */
export function canonicalEmail(email: string): string {
  const normalized = email.trim().toLowerCase()
  const at = normalized.lastIndexOf('@')
  if (at <= 0) return normalized
  const local = normalized.slice(0, at)
  const rawDomain = normalized.slice(at + 1)
  const plus = local.indexOf('+')
  const withoutTag = plus > 0 ? local.slice(0, plus) : local
  if (rawDomain === 'gmail.com' || rawDomain === 'googlemail.com') {
    const withoutDots = withoutTag.replace(/\./g, '')
    return `${withoutDots || withoutTag}@gmail.com`
  }
  return `${withoutTag}@${rawDomain}`
}

/** One-way SHA-256 hash of `canonicalEmail(email)` used to persist Free monthly usage without storing PII. */
export function usageIdentityKey(email: string | null | undefined): string | null {
  if (!email || !email.trim()) return null
  return createHash('sha256').update(canonicalEmail(email)).digest('hex')
}

export function isProActive(record: BillingRecord | null, now: number): boolean {
  if (!record || record.plan !== 'pro') return false
  if (record.status === 'active') return true
  const endMs = record.currentPeriodEnd ? Date.parse(record.currentPeriodEnd) : NaN
  if (!Number.isFinite(endMs) || endMs <= now) return false
  // Honor remaining paid time if the user cancelled at period end or renewal is in grace period.
  if (record.status === 'cancelled' && record.cancelAtPeriodEnd) return true
  if (record.status === 'past_due') return true
  return false
}

export function utcMonthPeriod(now: number): BillingPeriod {
  const date = new Date(now)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const start = new Date(Date.UTC(year, month, 1))
  const end = new Date(Date.UTC(year, month + 1, 1))
  return {
    key: `${year}-${String(month + 1).padStart(2, '0')}`,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  }
}

export function periodFor(record: BillingRecord | null, now: number): BillingPeriod {
  if (isProActive(record, now) && record?.currentPeriodStart && record.currentPeriodEnd) {
    const startMs = Date.parse(record.currentPeriodStart)
    const endMs = Date.parse(record.currentPeriodEnd)
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      const subPart = record.subscriptionId ? `${record.subscriptionId}-` : ''
      return {
        key: `sub-${subPart}${record.currentPeriodStart.slice(0, 10)}`,
        startIso: new Date(startMs).toISOString(),
        endIso: new Date(endMs).toISOString(),
      }
    }
  }
  return utcMonthPeriod(now)
}

export function buildBillingStatus(
  record: BillingRecord | null,
  usage: UsageCounts,
  now: number,
  priceLabel = PRO_PRICE_LABEL,
): BillingStatus {
  const pro = isProActive(record, now)
  const period = periodFor(record, now)
  const current = record ?? EMPTY_BILLING_RECORD
  return {
    enabled: true,
    plan: pro ? 'pro' : 'free',
    status: current.status,
    cancelAtPeriodEnd: current.cancelAtPeriodEnd,
    currentPeriodStart: pro ? current.currentPeriodStart : null,
    currentPeriodEnd: pro ? current.currentPeriodEnd : null,
    usage: {
      fastUsed: usage.fastUsed,
      fastLimit: pro ? null : FREE_FAST_LIMIT,
      deepUsed: usage.deepUsed,
      deepLimit: pro ? PRO_DEEP_LIMIT : FREE_DEEP_LIMIT,
      periodEnd: period.endIso,
    },
    priceLabel,
    canManage: Boolean(current.customerId),
  }
}

export function disabledBillingStatus(priceLabel = PRO_PRICE_LABEL): BillingStatus {
  const period = utcMonthPeriod(Date.now())
  return {
    enabled: false,
    plan: 'free',
    status: 'none',
    cancelAtPeriodEnd: false,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    usage: {
      fastUsed: 0,
      fastLimit: null,
      deepUsed: 0,
      deepLimit: 0,
      periodEnd: period.endIso,
    },
    priceLabel,
    canManage: false,
  }
}

/** Plain, non-linked wording safe under Google Play's consumption-only Payments policy. */
export function quotaExceededDetail(mode: ChatMode, status: BillingStatus): string {
  if (status.plan === 'pro') {
    return `You've used all ${PRO_DEEP_LIMIT} Deep analyses for this billing period. Fast questions remain available.`
  }
  if (mode === 'deep') {
    return `You've used all ${FREE_DEEP_LIMIT} free Deep analyses for this month. To upgrade to Pro, visit homeoremedica.com and sign in with the same account.`
  }
  return `You've used all ${FREE_FAST_LIMIT} free Fast questions for this month. To upgrade to Pro, visit homeoremedica.com and sign in with the same account.`
}

function normalizeStatus(raw: unknown): SubscriptionStatus {
  return typeof raw === 'string' && VALID_STATUSES.has(raw as SubscriptionStatus)
    ? (raw as SubscriptionStatus)
    : 'none'
}

function isSubscriptionEvent(event: UnwrapWebhookEvent): event is Extract<
  UnwrapWebhookEvent,
  { type: `subscription.${string}` }
> {
  return typeof event.type === 'string' && event.type.startsWith('subscription.')
}

function parseIsoOrNull(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

/**
 * Resolve a Dodo subscription webhook into a persisted billing state and apply it idempotently.
 * Returns whether the event was applied.
 */
export async function applyDodoWebhookEvent(
  store: BillingStore,
  event: UnwrapWebhookEvent,
  webhookId: string,
  proProductId: string,
  now = Date.now(),
  userExists?: (userId: string) => Promise<boolean>,
): Promise<{ handled: boolean; applied: boolean; reason?: string }> {
  if (!isSubscriptionEvent(event)) {
    return { handled: false, applied: false, reason: 'ignored_event_type' }
  }
  const data = event.data as unknown as Record<string, unknown>
  const customer = (typeof data.customer === 'object' && data.customer !== null ? data.customer : {}) as Record<string, unknown>
  const metadata = (typeof data.metadata === 'object' && data.metadata !== null ? data.metadata : {}) as Record<string, unknown>

  const customerId = typeof customer.customer_id === 'string' && customer.customer_id.trim()
    ? customer.customer_id.trim()
    : null
  const subscriptionId = typeof data.subscription_id === 'string' && data.subscription_id.trim()
    ? data.subscription_id.trim()
    : null
  const productId = typeof data.product_id === 'string' && data.product_id.trim()
    ? data.product_id.trim()
    : null
  if (productId !== proProductId) {
    return { handled: false, applied: false, reason: 'unrelated_product' }
  }

  const metadataUid = typeof metadata.firebase_uid === 'string' && metadata.firebase_uid.trim()
    ? metadata.firebase_uid.trim()
    : null
  const userId = metadataUid ?? (customerId ? await store.findUserByCustomer(customerId) : null)
  if (!userId) {
    return { handled: false, applied: false, reason: 'unknown_user' }
  }
  if (userExists && !(await userExists(userId))) {
    return { handled: false, applied: false, reason: 'user_deleted' }
  }

  const eventMs = Date.parse(event.timestamp)
  const eventAt = Number.isFinite(eventMs) ? eventMs : now
  const status = normalizeStatus(data.status)
  const nextRecord: Omit<BillingRecord, 'lastEventAt' | 'updatedAt'> = {
    plan: 'pro',
    status,
    customerId,
    subscriptionId,
    productId,
    cancelAtPeriodEnd: data.cancel_at_next_billing_date === true,
    currentPeriodStart: parseIsoOrNull(data.previous_billing_date),
    currentPeriodEnd: parseIsoOrNull(data.next_billing_date),
  }

  const applied = await store.applyWebhook(webhookId, userId, eventAt, nextRecord)
  return { handled: true, applied }
}

/** Real Dodo Payments client backed by the official `dodopayments` SDK. */
export function createDodoClient(config: BillingConfig): DodoClient {
  const client = new DodoPayments({
    bearerToken: config.apiKey,
    webhookKey: config.webhookSecret,
    environment: config.environment,
  })
  return {
    async createCheckout({ userId, email, name, productId, returnUrl }) {
      const session = await client.checkoutSessions.create({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: {
          email,
          ...(name?.trim() ? { name: name.trim() } : {}),
        },
        metadata: { firebase_uid: userId },
        return_url: returnUrl,
        feature_flags: {
          allow_customer_editing_email: false,
        },
      })
      if (!session.checkout_url) {
        throw new Error('Dodo Payments did not return a checkout URL.')
      }
      return { sessionId: session.session_id, checkoutUrl: session.checkout_url }
    },
    async createPortal(customerId, returnUrl) {
      const session = await client.customers.customerPortal.create(customerId, { return_url: returnUrl })
      return { portalUrl: session.link }
    },
    verifyWebhook(rawBody, headers) {
      return client.webhooks.unwrap(rawBody, { headers })
    },
  }
}

function billingFirestore(projectId: string): Firestore {
  const name = `accounts-${projectId}`
  const existing = getApps().find((app) => app.name === name)
  const app: App = existing ?? initializeApp({ projectId }, name)
  const db = getFirestore(app)
  try {
    db.settings({ ignoreUndefinedProperties: true })
  } catch {
    // Settings may already have been applied by firebaseAccounts on the same app instance.
  }
  return db
}

/**
 * Firestore-backed billing and usage store.
 * Subscription state and monthly usage live under `users/{userId}` so deleting the account
 * removes them together with chats and feedback.
 */
export class FirestoreBillingStore implements BillingStore {
  readonly #db: Firestore

  constructor(db: Firestore) {
    this.#db = db
  }

  #billingDoc(userId: string) {
    return this.#db.collection('users').doc(userId).collection('billing').doc('state')
  }

  #usageDoc(userId: string, periodKey: string) {
    return this.#db.collection('users').doc(userId).collection('usage').doc(periodKey)
  }

  #identityUsageDoc(identityKey: string, periodKey: string) {
    return this.#db.collection('usage_identities').doc(identityKey).collection('periods').doc(periodKey)
  }

  #customerDoc(customerId: string) {
    return this.#db.collection('dodo_customers').doc(customerId)
  }

  #webhookDoc(webhookId: string) {
    return this.#db.collection('dodo_webhook_events').doc(webhookId)
  }

  async getBilling(userId: string): Promise<BillingRecord | null> {
    const snap = await this.#billingDoc(userId).get()
    return snap.exists ? (snap.data() as BillingRecord) : null
  }

  async getUsage(userId: string, periodKey: string, identityKey: string | null = null): Promise<UsageCounts> {
    const [userSnap, identitySnap] = await Promise.all([
      this.#usageDoc(userId, periodKey).get(),
      identityKey ? this.#identityUsageDoc(identityKey, periodKey).get() : Promise.resolve(null),
    ])
    const userFast = userSnap.exists ? Number(userSnap.get('fastUsed') ?? 0) : 0
    const userDeep = userSnap.exists ? Number(userSnap.get('deepUsed') ?? 0) : 0
    const idFast = identitySnap?.exists ? Number(identitySnap.get('fastUsed') ?? 0) : 0
    const idDeep = identitySnap?.exists ? Number(identitySnap.get('deepUsed') ?? 0) : 0
    return {
      fastUsed: Math.max(userFast, idFast),
      deepUsed: Math.max(userDeep, idDeep),
    }
  }

  async reserve(
    userId: string,
    mode: ChatMode,
    now: number,
    priceLabel: string,
    email: string | null = null,
  ): Promise<ReserveResult> {
    const billingRef = this.#billingDoc(userId)
    return this.#db.runTransaction(async (tx) => {
      const billingSnap = await tx.get(billingRef)
      const record = billingSnap.exists ? (billingSnap.data() as BillingRecord) : null
      const pro = isProActive(record, now)
      const period = periodFor(record, now)
      const identityKey = pro ? null : usageIdentityKey(email)
      const usageRef = this.#usageDoc(userId, period.key)
      const identityRef = identityKey ? this.#identityUsageDoc(identityKey, period.key) : null
      const [usageSnap, identitySnap] = await Promise.all([
        tx.get(usageRef),
        identityRef ? tx.get(identityRef) : Promise.resolve(null),
      ])
      const userUsage: UsageCounts = usageSnap.exists
        ? {
            fastUsed: Number(usageSnap.get('fastUsed') ?? 0),
            deepUsed: Number(usageSnap.get('deepUsed') ?? 0),
          }
        : { fastUsed: 0, deepUsed: 0 }
      const identityUsage: UsageCounts = identitySnap?.exists
        ? {
            fastUsed: Number(identitySnap.get('fastUsed') ?? 0),
            deepUsed: Number(identitySnap.get('deepUsed') ?? 0),
          }
        : { fastUsed: 0, deepUsed: 0 }
      const usage: UsageCounts = {
        fastUsed: Math.max(userUsage.fastUsed, identityUsage.fastUsed),
        deepUsed: Math.max(userUsage.deepUsed, identityUsage.deepUsed),
      }
      const status = buildBillingStatus(record, usage, now, priceLabel)
      const limit = mode === 'deep' ? status.usage.deepLimit : status.usage.fastLimit
      const used = mode === 'deep' ? usage.deepUsed : usage.fastUsed
      if (limit !== null && used >= limit) {
        return { allowed: false, status }
      }
      const nextUsage: UsageCounts =
        mode === 'deep' ? { ...usage, deepUsed: usage.deepUsed + 1 } : { ...usage, fastUsed: usage.fastUsed + 1 }
      tx.set(usageRef, { ...nextUsage, updatedAt: now }, { merge: true })
      if (identityRef) {
        tx.set(identityRef, { ...nextUsage, updatedAt: now }, { merge: true })
      }
      return {
        allowed: true,
        reservation: { periodKey: period.key, mode, identityKey },
        status: buildBillingStatus(record, nextUsage, now, priceLabel),
      }
    })
  }

  async release(userId: string, reservation: QuotaReservation): Promise<void> {
    const usageRef = this.#usageDoc(userId, reservation.periodKey)
    const identityRef = reservation.identityKey
      ? this.#identityUsageDoc(reservation.identityKey, reservation.periodKey)
      : null
    await this.#db.runTransaction(async (tx) => {
      const [snap, identitySnap] = await Promise.all([
        tx.get(usageRef),
        identityRef ? tx.get(identityRef) : Promise.resolve(null),
      ])
      const now = Date.now()
      const decrement = (doc: typeof snap): UsageCounts => {
        const fastUsed = Number(doc.get('fastUsed') ?? 0)
        const deepUsed = Number(doc.get('deepUsed') ?? 0)
        return reservation.mode === 'deep'
          ? { fastUsed, deepUsed: Math.max(0, deepUsed - 1) }
          : { fastUsed: Math.max(0, fastUsed - 1), deepUsed }
      }
      if (snap.exists) {
        tx.set(usageRef, { ...decrement(snap), updatedAt: now }, { merge: true })
      }
      if (identityRef && identitySnap?.exists) {
        tx.set(identityRef, { ...decrement(identitySnap), updatedAt: now }, { merge: true })
      }
    })
  }

  async linkCustomer(userId: string, customerId: string): Promise<void> {
    await this.#customerDoc(customerId).set({ userId, updatedAt: Date.now() }, { merge: true })
  }

  async findUserByCustomer(customerId: string): Promise<string | null> {
    const snap = await this.#customerDoc(customerId).get()
    const userId = snap.exists ? snap.get('userId') : null
    return typeof userId === 'string' && userId.trim() ? userId : null
  }

  async applyWebhook(
    webhookId: string,
    userId: string,
    eventAt: number,
    next: Omit<BillingRecord, 'lastEventAt' | 'updatedAt'>,
  ): Promise<boolean> {
    const webhookRef = this.#webhookDoc(webhookId)
    const billingRef = this.#billingDoc(userId)
    const customerRef = next.customerId ? this.#customerDoc(next.customerId) : null
    return this.#db.runTransaction(async (tx) => {
      const [eventSnap, billingSnap, customerSnap] = await Promise.all([
        tx.get(webhookRef),
        tx.get(billingRef),
        customerRef ? tx.get(customerRef) : Promise.resolve(null),
      ])
      if (eventSnap.exists) return false
      const current = billingSnap.exists ? (billingSnap.data() as BillingRecord) : null
      const now = Date.now()
      tx.set(webhookRef, { userId, eventAt, processedAt: now })
      if (customerSnap?.exists) {
        const existingOwner = customerSnap.get('userId')
        if (typeof existingOwner === 'string' && existingOwner.trim() && existingOwner !== userId) {
          return false
        }
      }
      if (current && current.lastEventAt > eventAt) return false
      if (customerRef) {
        tx.set(customerRef, { userId, updatedAt: now }, { merge: true })
      }
      tx.set(billingRef, {
        ...next,
        customerId: next.customerId ?? current?.customerId ?? null,
        subscriptionId: next.subscriptionId ?? current?.subscriptionId ?? null,
        lastEventAt: eventAt,
        updatedAt: now,
      })
      return true
    })
  }

  async deleteCustomerLinks(userId: string): Promise<void> {
    const snapshot = await this.#db.collection('dodo_customers').where('userId', '==', userId).get()
    if (snapshot.empty) return
    const batch = this.#db.batch()
    for (const doc of snapshot.docs) batch.delete(doc.ref)
    await batch.commit()
  }
}

export function firestoreBillingService(projectId: string, config: BillingConfig): BillingService {
  if (!config.apiKey || !config.webhookSecret || !config.proProductId) {
    throw new ConfigurationError('Dodo Payments requires DODO_API_KEY, DODO_WEBHOOK_SECRET, and DODO_PRO_PRODUCT_ID')
  }
  return {
    config,
    store: new FirestoreBillingStore(billingFirestore(projectId)),
    dodo: createDodoClient(config),
  }
}
