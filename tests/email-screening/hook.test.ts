// tests/email-screening/hook.test.ts
// Supabase Before User Created hook. Allowed and rejected are both HTTP 200,
// so every assertion checks the body. Screening and the limiter are mocked;
// the cap runs against Postgres in screening.db.test.ts.

import { randomBytes } from 'node:crypto'
import { Webhook } from 'standardwebhooks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const limiter = vi.hoisted(() => ({
  getRateLimitSecret: vi.fn<() => string | undefined>(),
  consumeRateLimit: vi.fn(),
}))
vi.mock('@/lib/rate-limit', () => limiter)

const screening = vi.hoisted(() => ({ screenEmail: vi.fn() }))
vi.mock('@/lib/email-screening', () => screening)

const prismaMock = vi.hoisted(() => ({}))
vi.mock('@/app/lib/db', () => ({ default: prismaMock }))

const { POST, runtime, dynamic } = await import('@/app/api/auth/hooks/before-user-created/route')

const newSecret = () => randomBytes(32).toString('base64')
const SECRET = newSecret()
const IP = '198.51.100.23'

function payload(overrides: { email?: unknown; ip?: unknown } = {}) {
  return {
    metadata: { uuid: 'd6b1c8f0', time: '2027-01-04T12:00:00Z', name: 'before-user-created', ip_address: 'ip' in overrides ? overrides.ip : IP },
    user: { id: 'u1', aud: 'authenticated', role: '', email: 'email' in overrides ? overrides.email : 'ada@acme.example', phone: '', app_metadata: { provider: 'email' } },
  }
}

function signedRequest(body: unknown, { secret = SECRET, timestamp = new Date() }: { secret?: string; timestamp?: Date } = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body)
  const id = `msg_${randomBytes(6).toString('hex')}`
  return new Request('https://app.test/api/auth/hooks/before-user-created', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(Math.floor(timestamp.getTime() / 1000)),
      'webhook-signature': new Webhook(secret).sign(id, timestamp, raw),
    },
    body: raw,
  })
}

async function send(request: Request) {
  const response = await POST(request)
  return { status: response.status, body: await response.json() }
}

const ALLOWED = { status: 200, body: {} }
const rejected = (httpCode: number, message: string) => ({ status: 200, body: { error: { http_code: httpCode, message } } })

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('SUPABASE_AUTH_HOOK_SECRET', `v1,whsec_${SECRET}`)
  limiter.getRateLimitSecret.mockReturnValue('rate-limit-secret')
  limiter.consumeRateLimit.mockResolvedValue({ allowed: true })
  screening.screenEmail.mockResolvedValue({ ok: true })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('route config', () => {
  it('runs on Node and is never cached', () => {
    expect(runtime).toBe('nodejs')
    expect(dynamic).toBe('force-dynamic')
  })
})

describe('signature', () => {
  it('returns 500 when the secret is not configured', async () => {
    vi.stubEnv('SUPABASE_AUTH_HOOK_SECRET', '')
    const { status } = await send(signedRequest(payload()))
    expect(status).toBe(500)
    expect(console.error).toHaveBeenCalled()
    expect(screening.screenEmail).not.toHaveBeenCalled()
  })

  it('accepts a valid signature', async () => {
    await expect(send(signedRequest(payload()))).resolves.toEqual(ALLOWED)
  })

  it('rejects a signature made with another secret', async () => {
    const { status } = await send(signedRequest(payload(), { secret: newSecret() }))
    expect(status).toBe(401)
    expect(screening.screenEmail).not.toHaveBeenCalled()
    expect(limiter.consumeRateLimit).not.toHaveBeenCalled()
  })

  it('rejects a tampered body', async () => {
    const request = signedRequest(payload())
    const tampered = new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify(payload({ email: 'other@acme.example' })),
    })
    expect((await send(tampered)).status).toBe(401)
  })

  it('rejects a stale timestamp', async () => {
    const { status } = await send(signedRequest(payload(), { timestamp: new Date(Date.now() - 10 * 60_000) }))
    expect(status).toBe(401)
  })

  it('rejects missing signature headers', async () => {
    const request = new Request('https://app.test/api/auth/hooks/before-user-created', {
      method: 'POST',
      body: JSON.stringify(payload()),
    })
    expect((await send(request)).status).toBe(401)
  })

  it('rejects a correctly signed body that is not JSON', async () => {
    expect((await send(signedRequest('not json'))).status).toBe(401)
  })

  it('accepts any of several "|"-joined secrets during rotation', async () => {
    const next = newSecret()
    vi.stubEnv('SUPABASE_AUTH_HOOK_SECRET', `v1,whsec_${SECRET}|v1,whsec_${next}`)
    await expect(send(signedRequest(payload()))).resolves.toEqual(ALLOWED)
    await expect(send(signedRequest(payload(), { secret: next }))).resolves.toEqual(ALLOWED)
    expect((await send(signedRequest(payload(), { secret: newSecret() }))).status).toBe(401)
  })

  it('screens the email from the verified body', async () => {
    await send(signedRequest(payload({ email: ' Ada@Acme.example ' })))
    expect(screening.screenEmail).toHaveBeenCalledWith('Ada@Acme.example', prismaMock, { checkKnownUser: false })
  })
})

describe('screening', () => {
  it.each([
    ['invalid', 'Enter a valid email address.'],
    ['disposable', 'Please use a permanent email address (e.g., Gmail, Outlook, or work email).'],
    ['no_mail_servers', 'That email domain doesn’t appear to receive mail. Please check the address for typos.'],
  ] as const)('rejects %s with http_code 400 in a 200 response', async (reason, message) => {
    screening.screenEmail.mockResolvedValue({ ok: false, reason })
    await expect(send(signedRequest(payload()))).resolves.toEqual(rejected(400, message))
  })

  it.each([undefined, null, '', '   '])('allows a sign-up with no email (%j)', async (email) => {
    await expect(send(signedRequest(payload({ email })))).resolves.toEqual(ALLOWED)
    expect(screening.screenEmail).not.toHaveBeenCalled()
  })

  it('fails open when screening throws', async () => {
    screening.screenEmail.mockRejectedValue(new Error('db down'))
    await expect(send(signedRequest(payload()))).resolves.toEqual(ALLOWED)
    expect(console.error).toHaveBeenCalled()
  })
})

describe('per-network sign-up cap', () => {
  const CAP = 'Too many accounts have been created from your network today. Please try again tomorrow, or contact us if you think this is a mistake.'

  it('charges the network bucket, 10 a day by default', async () => {
    await send(signedRequest(payload()))
    expect(limiter.consumeRateLimit).toHaveBeenCalledWith(
      prismaMock,
      { key: `signup-ip:${IP}`, max: 10, windowMs: 86_400_000 },
      'rate-limit-secret'
    )
  })

  it('groups IPv6 by /64 and uses the env limit', async () => {
    vi.stubEnv('SIGNUP_LIMIT_PER_IP_PER_DAY', '3')
    await send(signedRequest(payload({ ip: '2001:db8:aa:bb:1:2:3:4' })))
    expect(limiter.consumeRateLimit.mock.calls[0][1]).toEqual({
      key: 'signup-ip:2001:db8:aa:bb::/64',
      max: 3,
      windowMs: 86_400_000,
    })
  })

  it('rejects over the cap with http_code 403, before screening, without logging the IP', async () => {
    limiter.consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 3600 })

    await expect(send(signedRequest(payload()))).resolves.toEqual(rejected(403, CAP))
    expect(screening.screenEmail).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalledOnce()

    const logged = [...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.error).mock.calls].flat().join(' ')
    expect(logged).not.toContain(IP)
  })

  it('checks the cap before screening', async () => {
    await send(signedRequest(payload()))
    expect(limiter.consumeRateLimit.mock.invocationCallOrder[0]).toBeLessThan(
      screening.screenEmail.mock.invocationCallOrder[0]
    )
  })

  it.each([
    ['disabled', () => vi.stubEnv('SIGNUP_IP_LIMIT_ENABLED', 'false')],
    ['no rate-limit secret', () => limiter.getRateLimitSecret.mockReturnValue(undefined)],
  ])('fails open when %s', async (_label, arrange) => {
    arrange()
    limiter.consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 })
    await expect(send(signedRequest(payload()))).resolves.toEqual(ALLOWED)
    expect(limiter.consumeRateLimit).not.toHaveBeenCalled()
  })

  it.each([undefined, null, '', 'unknown', '198.51.100.23:443', 42])('fails open on an unusable IP (%j)', async (ip) => {
    await expect(send(signedRequest(payload({ ip })))).resolves.toEqual(ALLOWED)
    expect(limiter.consumeRateLimit).not.toHaveBeenCalled()
  })

  it('fails open when the limiter throws', async () => {
    limiter.consumeRateLimit.mockRejectedValue(new Error('connection refused'))
    await expect(send(signedRequest(payload()))).resolves.toEqual(ALLOWED)
  })

  it('never logs the IP on any path', async () => {
    limiter.consumeRateLimit.mockRejectedValueOnce(new Error('connection refused'))
    await send(signedRequest(payload()))
    limiter.consumeRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 60 })
    await send(signedRequest(payload()))
    screening.screenEmail.mockRejectedValueOnce(new Error('db down'))
    await send(signedRequest(payload()))

    const logged = [...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.error).mock.calls]
      .flat()
      .map((value) => (value instanceof Error ? value.message : String(value)))
      .join(' ')
    expect(logged).not.toContain(IP)
  })
})
