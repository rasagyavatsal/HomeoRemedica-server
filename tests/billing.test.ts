import type { UnwrapWebhookEvent } from 'dodopayments/resources/webhooks/webhooks.js'
import { describe, expect, it, vi } from 'vitest'

import { type ChatHandler, createApp } from '../src/app.ts'
import {
  type BillingConfig,
  type BillingRecord,
  type BillingService,
  type BillingStore,
  type DodoClient,
  type QuotaReservation,
  type ReserveResult,
  type UsageCounts,
  applyDodoWebhookEvent,
  buildBillingStatus,
  canonicalEmail,
  isProActive,
  periodFor,
  quotaExceededDetail,
  usageIdentityKey,
} from '../src/billing.ts'
import { FREE_DEEP_LIMIT, FREE_FAST_LIMIT, PRO_DEEP_LIMIT, PRO_PRICE_LABEL, type ChatMode, type ChatResponse } from '../src/contracts.ts'
import { ProviderError } from '../src/errors.ts'
import { fakeAccounts } from './fakes.ts'

class MemoryBillingStore implements BillingStore {
  readonly billing = new Map<string, BillingRecord>()
  readonly usage = new Map<string, UsageCounts>()
  readonly identityUsage = new Map<string, UsageCounts>()
  readonly customers = new Map<string, string>()
  readonly webhooks = new Set<string>()

  #usageKey(userId: string, periodKey: string) {
    return `${userId}:${periodKey}`
  }

  #identityKey(identityKey: string, periodKey: string) {
    return `${identityKey}:${periodKey}`
  }

  async getBilling(userId: string) {
    return this.billing.get(userId) ?? null
  }

  async getUsage(userId: string, periodKey: string, identityKey: string | null = null) {
    const user = this.usage.get(this.#usageKey(userId, periodKey)) ?? { fastUsed: 0, deepUsed: 0 }
    const identity = identityKey ? (this.identityUsage.get(this.#identityKey(identityKey, periodKey)) ?? { fastUsed: 0, deepUsed: 0 }) : { fastUsed: 0, deepUsed: 0 }
    return {
      fastUsed: Math.max(user.fastUsed, identity.fastUsed),
      deepUsed: Math.max(user.deepUsed, identity.deepUsed),
    }
  }

  async reserve(
    userId: string,
    mode: ChatMode,
    now: number,
    priceLabel: string,
    email: string | null = null,
  ): Promise<ReserveResult> {
    const record = this.billing.get(userId) ?? null
    const pro = isProActive(record, now)
    const period = periodFor(record, now)
    const identityKey = pro ? null : usageIdentityKey(email)
    const key = this.#usageKey(userId, period.key)
    const idKey = identityKey ? this.#identityKey(identityKey, period.key) : null
    const userCurrent = this.usage.get(key) ?? { fastUsed: 0, deepUsed: 0 }
    const idCurrent = idKey ? (this.identityUsage.get(idKey) ?? { fastUsed: 0, deepUsed: 0 }) : { fastUsed: 0, deepUsed: 0 }
    const current = {
      fastUsed: Math.max(userCurrent.fastUsed, idCurrent.fastUsed),
      deepUsed: Math.max(userCurrent.deepUsed, idCurrent.deepUsed),
    }
    const status = buildBillingStatus(record, current, now, priceLabel)
    const limit = mode === 'deep' ? status.usage.deepLimit : status.usage.fastLimit
    const used = mode === 'deep' ? current.deepUsed : current.fastUsed
    if (limit !== null && used >= limit) return { allowed: false, status }
    const next = mode === 'deep' ? { ...current, deepUsed: current.deepUsed + 1 } : { ...current, fastUsed: current.fastUsed + 1 }
    this.usage.set(key, next)
    if (idKey) this.identityUsage.set(idKey, next)
    return {
      allowed: true,
      reservation: { periodKey: period.key, mode, identityKey },
      status: buildBillingStatus(record, next, now, priceLabel),
    }
  }

  async release(userId: string, reservation: QuotaReservation) {
    const decrement = (current: UsageCounts): UsageCounts =>
      reservation.mode === 'deep'
        ? { ...current, deepUsed: Math.max(0, current.deepUsed - 1) }
        : { ...current, fastUsed: Math.max(0, current.fastUsed - 1) }
    const key = this.#usageKey(userId, reservation.periodKey)
    const current = this.usage.get(key)
    if (current) this.usage.set(key, decrement(current))
    if (reservation.identityKey) {
      const idKey = this.#identityKey(reservation.identityKey, reservation.periodKey)
      const idCurrent = this.identityUsage.get(idKey)
      if (idCurrent) this.identityUsage.set(idKey, decrement(idCurrent))
    }
  }

  deleteUserDocs(userId: string) {
    this.billing.delete(userId)
    for (const key of [...this.usage.keys()]) {
      if (key.startsWith(`${userId}:`)) this.usage.delete(key)
    }
  }

  async linkCustomer(userId: string, customerId: string) {
    this.customers.set(customerId, userId)
  }

  async findUserByCustomer(customerId: string) {
    return this.customers.get(customerId) ?? null
  }

  async applyWebhook(
    webhookId: string,
    userId: string,
    eventAt: number,
    next: Omit<BillingRecord, 'lastEventAt' | 'updatedAt'>,
  ) {
    if (this.webhooks.has(webhookId)) return false
    this.webhooks.add(webhookId)
    if (next.customerId) {
      const existingOwner = this.customers.get(next.customerId)
      if (existingOwner && existingOwner !== userId) return false
    }
    const current = this.billing.get(userId)
    if (current && current.lastEventAt > eventAt) return false
    if (next.customerId) this.customers.set(next.customerId, userId)
    this.billing.set(userId, {
      ...next,
      customerId: next.customerId ?? current?.customerId ?? null,
      subscriptionId: next.subscriptionId ?? current?.subscriptionId ?? null,
      lastEventAt: eventAt,
      updatedAt: eventAt,
    })
    return true
  }

  async deleteCustomerLinks(userId: string) {
    for (const [customerId, uid] of [...this.customers]) {
      if (uid === userId) this.customers.delete(customerId)
    }
  }
}

const config: BillingConfig = {
  apiKey: 'dodo-test-key',
  webhookSecret: 'whsec_test',
  proProductId: 'pdt_pro_monthly',
  environment: 'test_mode',
  returnUrl: 'https://homeoremedica.com/billing',
  priceLabel: PRO_PRICE_LABEL,
}

function subEvent(
  type: 'subscription.active' | 'subscription.renewed' | 'subscription.cancelled' | 'subscription.expired',
  overrides: Record<string, unknown> = {},
  timestamp = '2026-12-22T06:00:00.000Z',
): UnwrapWebhookEvent {
  return {
    business_id: 'bus_1',
    timestamp,
    type,
    data: {
      subscription_id: 'sub_1',
      product_id: 'pdt_pro_monthly',
      status: type === 'subscription.cancelled' ? 'cancelled' : type === 'subscription.expired' ? 'expired' : 'active',
      cancel_at_next_billing_date: false,
      previous_billing_date: '2026-12-22T06:00:00.000Z',
      next_billing_date: '2027-01-22T06:00:00.000Z',
      customer: { customer_id: 'cus_1', email: 'alice@example.com', name: 'alice' },
      metadata: { firebase_uid: 'alice' },
      ...overrides,
    },
  } as unknown as UnwrapWebhookEvent
}

function setup(options: { chatFailure?: Error | null; emails?: Record<string, string> } = {}) {
  const accounts = fakeAccounts(undefined, undefined, options.emails)
  const store = new MemoryBillingStore()
  let nextEvent: UnwrapWebhookEvent | Error = subEvent('subscription.active')
  const dodo: DodoClient = {
    createCheckout: vi.fn(async () => ({ sessionId: 'cks_1', checkoutUrl: 'https://checkout.dodopayments.com/session/cks_1' })),
    createPortal: vi.fn(async () => ({ portalUrl: 'https://portal.dodopayments.com/session/1' })),
    verifyWebhook: vi.fn(() => {
      if (nextEvent instanceof Error) throw nextEvent
      return nextEvent
    }),
  }
  const billing: BillingService = { config, store, dodo }
  const service: ChatHandler = {
    async chat(): Promise<ChatResponse> {
      if (options.chatFailure) throw options.chatFailure
      return { answer: 'Answer', corpusVersion: 'HomeoLM-1', model: 'test', sources: [] }
    },
    async compact({ history }) {
      if (options.chatFailure) throw options.chatFailure
      return { summary: 'Summary', history: history.slice(-2) }
    },
  }
  const app = createApp(
    { getService: async () => service, getAccounts: () => accounts, getBilling: () => billing },
    { rateLimiter: null, totalRateLimiter: null },
  )
  return { app, accounts, store, dodo, setWebhookEvent: (event: UnwrapWebhookEvent | Error) => { nextEvent = event } }
}

const read = (response: Response): Promise<any> => response.json()

describe('billing helpers', () => {
  it('honors remaining paid time on cancelled-at-period-end and past_due subscriptions', () => {
    const now = Date.parse('2026-12-25T00:00:00.000Z')
    const base: BillingRecord = {
      plan: 'pro',
      status: 'cancelled',
      customerId: 'cus_1',
      subscriptionId: 'sub_1',
      productId: 'pdt_pro_monthly',
      cancelAtPeriodEnd: true,
      currentPeriodStart: '2026-12-01T00:00:00.000Z',
      currentPeriodEnd: '2027-01-01T00:00:00.000Z',
      lastEventAt: now,
      updatedAt: now,
    }
    expect(isProActive(base, now)).toBe(true)
    expect(isProActive({ ...base, cancelAtPeriodEnd: false }, now)).toBe(false)
    expect(isProActive({ ...base, status: 'past_due', cancelAtPeriodEnd: false }, now)).toBe(true)
    expect(isProActive({ ...base, currentPeriodEnd: '2026-12-20T00:00:00.000Z' }, now)).toBe(false)
  })

  it('uses plain non-linked text for quota exceeded messages', () => {
    const freeStatus = buildBillingStatus(null, { fastUsed: FREE_FAST_LIMIT, deepUsed: FREE_DEEP_LIMIT }, Date.now())
    const deepMsg = quotaExceededDetail('deep', freeStatus)
    const fastMsg = quotaExceededDetail('fast', freeStatus)
    expect(deepMsg).not.toMatch(/https?:\/\/|\/billing/i)
    expect(fastMsg).not.toMatch(/https?:\/\/|\/billing/i)
    expect(deepMsg).toMatch(/visit homeoremedica\.com/i)
    expect(fastMsg).toMatch(/visit homeoremedica\.com/i)
  })

  it('normalizes canonical email identities across case, +tags, and Gmail dots/domains', () => {
    expect(canonicalEmail('  Alice.Smith+promo@GoogleMail.com ')).toBe('alicesmith@gmail.com')
    expect(canonicalEmail('alicesmith@gmail.com')).toBe('alicesmith@gmail.com')
    expect(canonicalEmail('First.Last+alias@Example.org')).toBe('first.last@example.org')
    expect(usageIdentityKey('Alice.Smith+1@gmail.com')).toBe(usageIdentityKey('alicesmith@googlemail.com'))
    expect(usageIdentityKey('  ')).toBeNull()
    expect(usageIdentityKey(null)).toBeNull()
  })

  it('deduplicates webhooks and rejects stale events out of order', async () => {
    const store = new MemoryBillingStore()
    const newer = subEvent('subscription.cancelled', { status: 'cancelled' }, '2026-12-22T07:00:00.000Z')
    const older = subEvent('subscription.active', { status: 'active' }, '2026-12-22T06:00:00.000Z')

    expect(await applyDodoWebhookEvent(store, newer, 'evt_1', 'pdt_pro_monthly')).toEqual({ handled: true, applied: true })
    expect(await applyDodoWebhookEvent(store, newer, 'evt_1', 'pdt_pro_monthly')).toEqual({ handled: true, applied: false })
    expect(await applyDodoWebhookEvent(store, older, 'evt_2', 'pdt_pro_monthly')).toEqual({ handled: true, applied: false })
    expect((await store.getBilling('alice'))?.status).toBe('cancelled')
  })
})

describe('billing API and quota enforcement', () => {
  it('exposes billingEnabled in /api/config and status for verified users only', async () => {
    const { app } = setup()
    expect((await read(await app.request('/api/config'))).billingEnabled).toBe(true)
    expect((await app.request('/api/billing/status')).status).toBe(401)
    expect((await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-guest-anon' } })).status).toBe(403)
    const res = await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } })
    expect(res.status).toBe(200)
    expect(await read(res)).toMatchObject({
      enabled: true,
      plan: 'free',
      status: 'none',
      usage: { fastUsed: 0, fastLimit: FREE_FAST_LIMIT, deepUsed: 0, deepLimit: FREE_DEEP_LIMIT },
      priceLabel: PRO_PRICE_LABEL,
      canManage: false,
    })
  })

  it('requires verified sign-in for chat and enforces Free deep limit with 402', async () => {
    const { app } = setup()
    const ask = (mode: ChatMode, token?: string) =>
      app.request('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: 'Tell me about Nux vomica', mode }),
      })

    expect((await ask('fast')).status).toBe(401)
    expect((await ask('fast', 'token-guest-anon')).status).toBe(403)
    expect((await ask('deep', 'token-alice')).status).toBe(200)
    expect((await ask('deep', 'token-alice')).status).toBe(200)
    const blocked = await ask('deep', 'token-alice')
    expect(blocked.status).toBe(402)
    const body = await read(blocked)
    expect(body.code).toBe('quota_exceeded')
    expect(body.detail).not.toMatch(/https?:\/\//)
    // Fast allowance stays separate from Deep.
    expect((await ask('fast', 'token-alice')).status).toBe(200)
  })

  it('releases reserved quota when chat fails with a provider error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { app, store } = setup({ chatFailure: new ProviderError('boom') })

    const response = await app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({ message: 'question', mode: 'deep' }),
    })

    expect(response.status).toBe(502)
    const status = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }))
    expect(status.usage.deepUsed).toBe(0)
    expect(store.usage.size).toBe(1)
  })

  it('creates checkout and portal sessions, activates Pro on valid webhook, and unlocks 60 deep queries', async () => {
    const { app, dodo, setWebhookEvent } = setup()

    const checkout = await app.request('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({}),
    })
    expect(checkout.status).toBe(200)
    expect(await read(checkout)).toEqual({ checkoutUrl: 'https://checkout.dodopayments.com/session/cks_1' })
    expect(dodo.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'alice', email: 'alice@example.com', productId: 'pdt_pro_monthly' }),
    )

    // Reject missing signature headers and invalid signatures.
    expect((await app.request('/api/webhooks/dodo', { method: 'POST', body: '{}' })).status).toBe(401)
    setWebhookEvent(new Error('bad sig'))
    const bad = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w1', 'webhook-signature': 'bad', 'webhook-timestamp': '1' },
      body: '{}',
    })
    expect(bad.status).toBe(401)

    // Valid webhook activates Pro.
    setWebhookEvent(subEvent('subscription.active'))
    const ok = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w2', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '1' },
      body: '{}',
    })
    expect(ok.status).toBe(200)
    expect(await read(ok)).toEqual({ received: true, handled: true, applied: true })

    const status = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }))
    expect(status).toMatchObject({
      plan: 'pro',
      status: 'active',
      canManage: true,
      usage: { fastLimit: null, deepLimit: PRO_DEEP_LIMIT },
    })

    // Already active Pro cannot start duplicate checkout.
    const dup = await app.request('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({}),
    })
    expect(dup.status).toBe(409)

    const portal = await app.request('/api/billing/portal', {
      method: 'POST',
      headers: { Authorization: 'Bearer token-alice' },
    })
    expect(portal.status).toBe(200)
    expect(await read(portal)).toEqual({ portalUrl: 'https://portal.dodopayments.com/session/1' })
  })

  it('ignores subscriptions for unrelated products without granting or downgrading Pro', async () => {
    const { app, store, setWebhookEvent } = setup()
    setWebhookEvent(subEvent('subscription.active', { product_id: 'pdt_other' }, '2026-12-22T06:00:00.000Z'))
    const res = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w3', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '1' },
      body: '{}',
    })
    expect(res.status).toBe(200)
    expect(await read(res)).toEqual({ received: true, handled: false, applied: false, reason: 'unrelated_product' })
    const status = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }))
    expect(status.plan).toBe('free')
    expect(store.customers.size).toBe(0)

    // Existing active Pro must not be overwritten by a newer webhook for a different product.
    setWebhookEvent(subEvent('subscription.active', { product_id: 'pdt_pro_monthly' }, '2026-12-22T07:00:00.000Z'))
    await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w4', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '2' },
      body: '{}',
    })
    setWebhookEvent(subEvent('subscription.cancelled', { product_id: 'pdt_other' }, '2026-12-22T08:00:00.000Z'))
    const ignored = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w5', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '3' },
      body: '{}',
    })
    expect(ignored.status).toBe(200)
    expect(await read(ignored)).toEqual({ received: true, handled: false, applied: false, reason: 'unrelated_product' })
    const after = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }))
    expect(after.plan).toBe('pro')
  })

  it('ignores late webhooks for deleted accounts without recreating billing or customer links', async () => {
    const { app, store, setWebhookEvent } = setup()
    setWebhookEvent(subEvent('subscription.active', { customer: { customer_id: 'cus_del' } }, '2026-12-22T06:00:00.000Z'))
    const first = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w-del-1', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '1' },
      body: '{}',
    })
    expect(await read(first)).toEqual({ received: true, handled: true, applied: true })

    const del = await app.request('/api/account', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-alice' },
    })
    expect(del.status).toBe(204)
    expect(store.customers.has('cus_del')).toBe(false)
    store.billing.delete('alice')

    setWebhookEvent(subEvent('subscription.renewed', { customer: { customer_id: 'cus_del' } }, '2026-12-22T07:00:00.000Z'))
    const late = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w-del-2', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '2' },
      body: '{}',
    })
    expect(await read(late)).toEqual({ received: true, handled: false, applied: false, reason: 'user_deleted' })
    expect(store.customers.has('cus_del')).toBe(false)
    expect(store.billing.has('alice')).toBe(false)
  })

  it('prevents stale or cross-user webhooks from hijacking an existing customer link', async () => {
    const { app, store, setWebhookEvent } = setup()
    setWebhookEvent(
      subEvent('subscription.active', {
        customer: { customer_id: 'cus_shared' },
        metadata: { firebase_uid: 'alice' },
      }, '2026-12-22T10:00:00.000Z'),
    )
    await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w-own-1', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '1' },
      body: '{}',
    })
    setWebhookEvent(
      subEvent('subscription.cancelled', {
        status: 'cancelled',
        customer: { customer_id: 'cus_shared' },
        metadata: { firebase_uid: 'bob' },
      }, '2026-12-22T08:00:00.000Z'),
    )
    const hijack = await app.request('/api/webhooks/dodo', {
      method: 'POST',
      headers: { 'webhook-id': 'w-own-2', 'webhook-signature': 'v1,abc', 'webhook-timestamp': '2' },
      body: '{}',
    })
    expect(await read(hijack)).toEqual({ received: true, handled: true, applied: false })
    expect(store.customers.get('cus_shared')).toBe('alice')
    expect(store.billing.has('bob')).toBe(false)
  })

  it('separates usage periods when a user resubscribes with a new subscription on the same UTC day', () => {
    const now = Date.parse('2026-12-22T12:00:00.000Z')
    const base: BillingRecord = {
      plan: 'pro',
      status: 'active',
      customerId: 'cus_1',
      subscriptionId: 'sub_old',
      productId: 'pdt_pro_monthly',
      cancelAtPeriodEnd: false,
      currentPeriodStart: '2026-12-22T01:00:00.000Z',
      currentPeriodEnd: '2027-01-22T01:00:00.000Z',
      lastEventAt: now,
      updatedAt: now,
    }
    const p1 = periodFor(base, now)
    const p2 = periodFor({ ...base, subscriptionId: 'sub_new', currentPeriodStart: '2026-12-22T05:00:00.000Z' }, now)
    expect(p1.key).not.toBe(p2.key)
  })

  it('keeps reserved quota when an SSE client aborts after text arrives and refunds before text', async () => {
    const accounts = fakeAccounts()
    const store = new MemoryBillingStore()
    const billing: BillingService = {
      config,
      store,
      dodo: {
        createCheckout: vi.fn(),
        createPortal: vi.fn(),
        verifyWebhook: vi.fn(),
      },
    }
    let emitText = false
    const service: ChatHandler = {
      async chat(_request, options): Promise<ChatResponse> {
        if (emitText) options?.onText?.('First word ')
        return new Promise<ChatResponse>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        })
      },
      async compact({ history }) {
        return { summary: 'Summary', history: history.slice(-2) }
      },
    }
    const app = createApp(
      { getService: async () => service, getAccounts: () => accounts, getBilling: () => billing },
      { rateLimiter: null, totalRateLimiter: null },
    )

    const runAbort = async (sendText: boolean) => {
      emitText = sendText
      const ac = new AbortController()
      const res = await app.request('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          Authorization: 'Bearer token-alice',
        },
        body: JSON.stringify({ message: 'question', mode: 'deep' }),
        signal: ac.signal,
      })
      const reader = res.body!.getReader()
      if (sendText) {
        await reader.read()
      }
      ac.abort()
      await reader.cancel()
      await new Promise((resolve) => setTimeout(resolve, 25))
      const status = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }))
      return status.usage.deepUsed as number
    }

    expect(await runAbort(false)).toBe(0)
    expect(await runAbort(true)).toBe(1)
  })

  it('persists Free monthly usage across account deletion and Gmail dot/+tag aliases', async () => {
    const { app, store } = setup({
      emails: {
        uid1: 'Alice.Smith@gmail.com',
        uid2: 'alicesmith+retry@googlemail.com',
      },
    })
    const ask = (mode: ChatMode, token: string) =>
      app.request('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: 'Tell me about Pulsatilla', mode }),
      })

    expect((await ask('deep', 'token-uid1')).status).toBe(200)
    expect((await ask('deep', 'token-uid1')).status).toBe(200)
    expect((await ask('deep', 'token-uid1')).status).toBe(402)

    // Delete uid1 (including its per-user usage docs, matching Firestore recursiveDelete).
    expect((await app.request('/api/account', { method: 'DELETE', headers: { Authorization: 'Bearer token-uid1' } })).status).toBe(204)
    store.deleteUserDocs('uid1')

    // Old token for deleted uid1 is rejected immediately via checkRevoked.
    expect((await ask('fast', 'token-uid1')).status).toBe(401)

    // Signing back up under a new UID with a Gmail alias keeps the monthly usage count.
    const status = await read(await app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-uid2' } }))
    expect(status.usage.deepUsed).toBe(2)
    expect((await ask('deep', 'token-uid2')).status).toBe(402)
    // Unused Fast allowance still remains available.
    expect((await ask('fast', 'token-uid2')).status).toBe(200)
  })

  it('enforces Free Fast quota on /api/chat/compact and releases on failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const compactBody = {
      history: [
        { role: 'user', content: 'Q1' },
        { role: 'assistant', content: 'A1' },
        { role: 'user', content: 'Q2' },
        { role: 'assistant', content: 'A2' },
      ],
    }
    const { app } = setup()
    const compact = () =>
      app.request('/api/chat/compact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
        body: JSON.stringify(compactBody),
      })

    for (let i = 0; i < FREE_FAST_LIMIT; i++) {
      expect((await compact()).status).toBe(200)
    }
    expect((await compact()).status).toBe(402)

    const failed = setup({ chatFailure: new ProviderError('boom') })
    const failedRes = await failed.app.request('/api/chat/compact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify(compactBody),
    })
    expect(failedRes.status).toBe(502)
    const afterFailure = await read(
      await failed.app.request('/api/billing/status', { headers: { Authorization: 'Bearer token-alice' } }),
    )
    expect(afterFailure.usage.fastUsed).toBe(0)
  })
})
