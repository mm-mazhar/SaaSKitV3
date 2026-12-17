// tests/contact/rate-limit-callers.test.ts
// How the invite procedure and the sign-in pre-flight use the shared limiter.
// The limiter itself is mocked here; it runs against Postgres in
// shared-rate-limit.test.ts.

import { call, ORPCError } from '@orpc/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ORPCContext } from '@/lib/orpc/context'

const limiter = vi.hoisted(() => ({
  getRateLimitSecret: vi.fn<() => string | undefined>(),
  consumeRateLimit: vi.fn(),
  refundRateLimit: vi.fn(),
}))
vi.mock('@/lib/rate-limit', () => limiter)

const prismaMock = vi.hoisted(() => ({}))
vi.mock('@/app/lib/db', () => ({ default: prismaMock }))

const requestHeaders = vi.hoisted(() => ({ value: new Headers() }))
vi.mock('next/headers', () => ({
  headers: vi.fn(async () => requestHeaders.value),
  cookies: vi.fn(async () => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() })),
}))
vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/app/lib/supabase/server', () => ({ getCachedUser: vi.fn(), createClient: vi.fn() }))
vi.mock('@/lib/analytics/posthog-server', () => ({
  captureServer: vi.fn(),
  flushAnalyticsAfterResponse: vi.fn(async () => {}),
}))
vi.mock('@/app/lib/email', () => ({
  sendInviteEmail: vi.fn(async () => {}),
  sendCancellationEmail: vi.fn(async () => {}),
}))

const createInvite = vi.hoisted(() => vi.fn())
vi.mock('@/lib/services/invitation-service', () => ({
  InvitationService: { createInvite, getInviteLink: vi.fn(() => 'https://app.test/invite/token') },
}))

const { organizationRouter } = await import('@/lib/orpc/routers/organization')
const { validateEmail } = await import('@/app/actions/auth-check')

const INVITE_INPUT = { email: 'teammate@example.com', role: 'MEMBER' as const, canManageBilling: false }

function inviteContext(): ORPCContext {
  // Structural stand-in for the real context; the db is never queried here.
  return {
    user: { id: 'user-1', email: 'owner@example.com' },
    db: prismaMock,
    orgId: 'org-1',
    role: 'OWNER',
    canManageBilling: true,
  } as unknown as ORPCContext
}

async function rejection(promise: Promise<unknown>) {
  const error = await promise.then(() => null, (e: unknown) => e)
  expect(error).toBeInstanceOf(ORPCError)
  return error as ORPCError<string, unknown>
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  limiter.getRateLimitSecret.mockReturnValue('test-secret')
  limiter.consumeRateLimit.mockResolvedValue({ allowed: true })
  limiter.refundRateLimit.mockResolvedValue(undefined)
  createInvite.mockResolvedValue({ id: 'invite-1', token: 't', workspaceIds: [], expiresAt: new Date(), organization: { name: 'Acme' }, inviter: { name: 'Owner' } })
  requestHeaders.value = new Headers()
})

describe('inviteMember rate limit', () => {
  it('charges one invite per inviter per organization per minute', async () => {
    await call(organizationRouter.inviteMember, INVITE_INPUT, { context: inviteContext() })

    expect(limiter.consumeRateLimit).toHaveBeenCalledWith(
      prismaMock,
      { key: 'invite:org-1:user-1', max: 1, windowMs: 60_000 },
      'test-secret'
    )
    expect(limiter.refundRateLimit).not.toHaveBeenCalled()
  })

  it('uses the invite limits from env', async () => {
    vi.stubEnv('INVITE_LIMIT_MAX', '3')
    vi.stubEnv('INVITE_LIMIT_WINDOW_SECONDS', '300')

    await call(organizationRouter.inviteMember, INVITE_INPUT, { context: inviteContext() })

    expect(limiter.consumeRateLimit.mock.calls[0][1]).toEqual({ key: 'invite:org-1:user-1', max: 3, windowMs: 300_000 })
  })

  it('rejects with the wait time when the limit is hit, without creating an invite', async () => {
    limiter.consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 42 })

    const error = await rejection(call(organizationRouter.inviteMember, INVITE_INPUT, { context: inviteContext() }))

    expect(error.code).toBe('PRECONDITION_FAILED')
    expect(error.message).toBe('Please wait 42 seconds before sending another invite.')
    expect(createInvite).not.toHaveBeenCalled()
  })

  it('fails closed when no secret is configured', async () => {
    limiter.getRateLimitSecret.mockReturnValue(undefined)

    const error = await rejection(call(organizationRouter.inviteMember, INVITE_INPUT, { context: inviteContext() }))

    expect(error.code).toBe('INTERNAL_SERVER_ERROR')
    expect(error.message).toBe('Invitations are temporarily unavailable.')
    expect(createInvite).not.toHaveBeenCalled()
  })

  it('refunds the attempt when the invite is not created', async () => {
    createInvite.mockRejectedValue(new Error('User is already a member of this organization'))

    const error = await rejection(call(organizationRouter.inviteMember, INVITE_INPUT, { context: inviteContext() }))

    expect(error.code).toBe('CONFLICT')
    expect(limiter.refundRateLimit).toHaveBeenCalledWith(
      prismaMock,
      { key: 'invite:org-1:user-1', max: 1, windowMs: 60_000 },
      'test-secret'
    )
  })
})

describe('validateEmail sign-in rate limit', () => {
  it('checks disposable addresses before charging the limit', async () => {
    const result = await validateEmail('someone@mailinator.com')

    expect(result.valid).toBe(false)
    expect(limiter.consumeRateLimit).not.toHaveBeenCalled()
  })

  it('charges the IP and the normalized email per 15 minutes', async () => {
    await expect(validateEmail('  Ada@Example.com ')).resolves.toEqual({ valid: true })

    const rules = limiter.consumeRateLimit.mock.calls.map(([, rule]) => rule)
    expect(rules).toEqual([
      { key: 'signin-ip:local', max: 30, windowMs: 900_000 },
      { key: 'signin-email:ada@example.com', max: 5, windowMs: 900_000 },
    ])
    expect(limiter.consumeRateLimit.mock.calls[0][0]).toBe(prismaMock)
  })

  it('uses the sign-in limits from env', async () => {
    vi.stubEnv('SIGNIN_LIMIT_PER_EMAIL', '2')
    vi.stubEnv('SIGNIN_LIMIT_PER_IP', '10')
    vi.stubEnv('SIGNIN_LIMIT_WINDOW_MINUTES', '5')

    await validateEmail('ada@example.com')

    expect(limiter.consumeRateLimit.mock.calls.map(([, rule]) => rule)).toEqual([
      { key: 'signin-ip:local', max: 10, windowMs: 300_000 },
      { key: 'signin-email:ada@example.com', max: 2, windowMs: 300_000 },
    ])
  })

  it('uses the real client IP on Vercel', async () => {
    vi.stubEnv('VERCEL', '1')
    requestHeaders.value = new Headers({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' })

    await validateEmail('ada@example.com')

    expect(limiter.consumeRateLimit.mock.calls[0][1].key).toBe('signin-ip:203.0.113.9')
  })

  it.each([
    [60, '1 minute'],
    [61, '2 minutes'],
    [840, '14 minutes'],
  ])('rejects with the wait rounded up to minutes (%is -> %s)', async (seconds, text) => {
    limiter.consumeRateLimit
      .mockResolvedValueOnce({ allowed: true })
      .mockResolvedValueOnce({ allowed: false, retryAfterSeconds: seconds })

    await expect(validateEmail('ada@example.com')).resolves.toEqual({
      valid: false,
      message: `Too many sign-in attempts. Please try again in ${text}.`,
    })
  })

  it('fails open without a secret', async () => {
    limiter.getRateLimitSecret.mockReturnValue(undefined)

    await expect(validateEmail('ada@example.com')).resolves.toEqual({ valid: true })
    expect(limiter.consumeRateLimit).not.toHaveBeenCalled()
  })

  it('fails open when the limiter throws', async () => {
    limiter.consumeRateLimit.mockRejectedValue(new Error('connection refused'))

    await expect(validateEmail('ada@example.com')).resolves.toEqual({ valid: true })
  })
})
