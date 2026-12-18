// tests/contact/submit.test.ts
// Contact delivery with Resend and the rate limiter mocked. The real rate
// limiter is covered against Postgres in rate-limit.db.test.ts.

import { call, ORPCError } from '@orpc/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ORPCContext } from '@/lib/orpc/context'
import type { ContactInput } from '@/lib/orpc/schemas/contact'

const { sendMock, consumeMock } = vi.hoisted(() => ({
  sendMock: vi.fn(),
  consumeMock: vi.fn(),
}))

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: sendMock }
  },
}))

vi.mock('@/lib/contact/rate-limit', () => ({
  consumeContactRateLimit: consumeMock,
}))

const { contactRouter } = await import('@/lib/orpc/routers/contact')

// Cloudflare siteverify; the bot-check tests set its answer.
const fetchMock = vi.fn<typeof fetch>()
const siteverify = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))

const SUBMISSION_ID = '6f1d7c1e-8a4b-4c39-9a51-3f0a8f6c2b11'

function input(overrides: Partial<ContactInput> = {}): ContactInput {
  return {
    name: 'Ada Visitor',
    email: 'ada@visitor.test',
    topic: 'general',
    message: 'Hello, I need help with my account.',
    website: '',
    submissionId: SUBMISSION_ID,
    ...overrides,
  }
}

const SAME_ORIGIN_REQUEST = { origin: 'https://app.test', host: 'app.test', ip: '203.0.113.7' }

// null builds a context with no request info, as server-side callers have.
function context(request: ORPCContext['request'] | null = SAME_ORIGIN_REQUEST) {
  return {
    user: null,
    db: {} as ORPCContext['db'],
    orgId: null,
    role: null,
    canManageBilling: false,
    request: request ?? undefined,
  } satisfies ORPCContext
}

function submit(data: ContactInput, ctx: ORPCContext = context()) {
  return call(contactRouter.submit, data, { context: ctx })
}

async function expectORPCError(promise: Promise<unknown>, code: string, message?: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e
  )
  expect(error).toBeInstanceOf(ORPCError)
  expect((error as ORPCError<string, unknown>).code).toBe(code)
  if (message) expect((error as ORPCError<string, unknown>).message).toBe(message)
  return error as ORPCError<string, unknown>
}

beforeEach(() => {
  sendMock.mockReset().mockResolvedValue({ data: { id: 'email_123' }, error: null })
  consumeMock.mockReset().mockResolvedValue(undefined)
  vi.stubEnv('RESEND_API_KEY', 're_test_placeholder')
  vi.stubEnv('RESEND_FROM', 'Support <noreply@app.test>')
  vi.stubEnv('CONTACT_RATE_LIMIT_SECRET', 'test-rate-limit-secret')
  vi.stubEnv('CRON_SECRET', '')
  vi.stubEnv('EMAIL_CONTACT', 'contact@app.test')
  vi.stubEnv('EMAIL_PRIVACY', 'privacy@app.test')
  vi.stubEnv('EMAIL_TERMS', 'terms@app.test')
  vi.stubEnv('PUBLIC_LEGAL_NAME_AS_DBA', 'AppCo')
  // Bot check off unless a test turns it on.
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY', '')
  vi.stubEnv('TURNSTILE_CONTACT_SECRET_KEY', '')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})

describe('contact.submit delivery', () => {
  it.each([
    ['general', 'contact@app.test', 'AppCo: General support'],
    ['privacy', 'privacy@app.test', 'AppCo: Privacy request'],
    ['terms', 'terms@app.test', 'AppCo: Terms and billing'],
  ] as const)('sends %s messages to %s with the visitor as reply-to only', async (topic, recipient, subject) => {
    await expect(submit(input({ topic }))).resolves.toEqual({ accepted: true })

    expect(sendMock).toHaveBeenCalledTimes(1)
    const [payload] = sendMock.mock.calls[0]
    expect(payload).toMatchObject({
      from: 'Support <noreply@app.test>',
      to: recipient,
      replyTo: 'ada@visitor.test',
      subject,
    })
    expect(payload.text).toContain('Reply email: ada@visitor.test')
    expect(payload.text).toContain('Hello, I need help with my account.')
  })

  it('sets an idempotency key derived from the submission id', async () => {
    await submit(input())

    expect(sendMock).toHaveBeenCalledWith(expect.anything(), { idempotencyKey: `contact/${SUBMISSION_ID}` })
  })

  it('charges the rate limit with the request IP and visitor email', async () => {
    await submit(input())

    expect(consumeMock).toHaveBeenCalledWith(expect.anything(), '203.0.113.7', 'ada@visitor.test', 'test-rate-limit-secret')
  })

  it('falls back to CRON_SECRET when no dedicated rate-limit secret is set', async () => {
    vi.stubEnv('CONTACT_RATE_LIMIT_SECRET', '')
    vi.stubEnv('CRON_SECRET', 'cron-secret')

    await expect(submit(input())).resolves.toEqual({ accepted: true })
    expect(consumeMock).toHaveBeenCalledWith(expect.anything(), expect.any(String), expect.any(String), 'cron-secret')
  })

  it('accepts a filled honeypot silently without sending or charging the limit', async () => {
    await expect(submit(input({ website: 'https://spam.test' }))).resolves.toEqual({ accepted: true })

    expect(sendMock).not.toHaveBeenCalled()
    expect(consumeMock).not.toHaveBeenCalled()
  })

  it.each([
    ['a different host', { origin: 'https://evil.test', host: 'app.test', ip: '1.1.1.1' }],
    ['a different port', { origin: 'https://app.test:8443', host: 'app.test', ip: '1.1.1.1' }],
    ['a missing Origin', { origin: null, host: 'app.test', ip: '1.1.1.1' }],
    ['an invalid Origin', { origin: 'null', host: 'app.test', ip: '1.1.1.1' }],
    ['no request info', null],
  ])('rejects a request with %s as FORBIDDEN', async (_label, request) => {
    await expectORPCError(submit(input(), context(request)), 'FORBIDDEN', 'Submit the form from our website.')

    expect(consumeMock).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('checks the origin before the honeypot', async () => {
    await expectORPCError(
      submit(input({ website: 'x' }), context({ origin: 'https://evil.test', host: 'app.test', ip: '1.1.1.1' })),
      'FORBIDDEN'
    )
  })

  it.each([
    ['no rate-limit secret', { CONTACT_RATE_LIMIT_SECRET: '', CRON_SECRET: '' }],
    ['no RESEND_API_KEY', { RESEND_API_KEY: '' }],
    ['no RESEND_FROM', { RESEND_FROM: '' }],
  ])('returns SERVICE_UNAVAILABLE with %s', async (_label, env) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)

    await expectORPCError(
      submit(input()),
      'SERVICE_UNAVAILABLE',
      'The contact form is temporarily unavailable. Please email us directly.'
    )
    expect(consumeMock).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('returns TOO_MANY_REQUESTS from the rate limiter without sending', async () => {
    consumeMock.mockRejectedValue(
      new ORPCError('TOO_MANY_REQUESTS', { message: 'Too many messages. Please try again later or email us directly.' })
    )

    await expectORPCError(
      submit(input()),
      'TOO_MANY_REQUESTS',
      'Too many messages. Please try again later or email us directly.'
    )
    expect(sendMock).not.toHaveBeenCalled()
  })

  it.each([
    ['returns an error', () => sendMock.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'API key re_secret is invalid' } })],
    ['returns no email id', () => sendMock.mockResolvedValue({ data: {}, error: null })],
    ['throws', () => sendMock.mockRejectedValue(new Error('socket hang up to api.resend.com'))],
  ])('hides provider details when Resend %s', async (_label, arrange) => {
    arrange()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const error = await expectORPCError(
      submit(input()),
      'SERVICE_UNAVAILABLE',
      'Your message could not be sent. Please try again or email us directly.'
    )
    expect(JSON.stringify(error.toJSON())).not.toMatch(/re_secret|resend\.com|validation_error/)
    consoleError.mockRestore()
  })

  it('rejects invalid input before doing any work', async () => {
    await expectORPCError(submit(input({ email: 'not-an-email' })), 'BAD_REQUEST')
    await expectORPCError(submit(input({ message: 'too short' })), 'BAD_REQUEST')
    expect(consumeMock).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })
})

describe('contact.submit bot check', () => {
  function enableCaptcha() {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY', '1x00000000000000000000AA')
    vi.stubEnv('TURNSTILE_CONTACT_SECRET_KEY', 'contact-widget-secret')
  }

  it('delivers when Cloudflare accepts the token', async () => {
    enableCaptcha()
    siteverify({ success: true })

    await expect(submit(input({ captchaToken: 'good-token' }))).resolves.toEqual({ accepted: true })

    const form = fetchMock.mock.calls[0][1]?.body as URLSearchParams
    expect(form.get('response')).toBe('good-token')
    expect(form.get('secret')).toBe('contact-widget-secret')
    expect(form.get('remoteip')).toBe('203.0.113.7')
    expect(consumeMock).toHaveBeenCalledTimes(1)
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it('rejects a missing token without calling Cloudflare, charging the limit, or sending', async () => {
    enableCaptcha()

    await expectORPCError(submit(input()), 'BAD_REQUEST', 'Please complete the verification and try again.')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(consumeMock).not.toHaveBeenCalled()
    expect(sendMock).not.toHaveBeenCalled()
  })

  it.each(['invalid-input-response', 'timeout-or-duplicate'])(
    'rejects a token Cloudflare refuses (%s) without charging the limit or sending',
    async (code) => {
      enableCaptcha()
      siteverify({ success: false, 'error-codes': [code] })

      await expectORPCError(
        submit(input({ captchaToken: 'bad-token' })),
        'BAD_REQUEST',
        'Verification failed. Please try again.'
      )

      expect(consumeMock).not.toHaveBeenCalled()
      expect(sendMock).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['is down', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    ['returns 503', () => siteverify({}, 503)],
    ['rejects our secret', () => siteverify({ success: false, 'error-codes': ['invalid-input-secret'] })],
  ])('still delivers when Cloudflare %s, with the rate limit applied', async (_label, arrange) => {
    enableCaptcha()
    arrange()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(submit(input({ captchaToken: 'any-token' }))).resolves.toEqual({ accepted: true })
    expect(consumeMock).toHaveBeenCalledTimes(1)
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['nothing set', {}],
    ['only the site key', { NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY: 'site' }],
    ['only the secret', { TURNSTILE_CONTACT_SECRET_KEY: 'secret' }],
  ])('needs no token and calls no Cloudflare when %s', async (_label, env) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)

    await expect(submit(input())).resolves.toEqual({ accepted: true })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it('returns on the honeypot before any Cloudflare call', async () => {
    enableCaptcha()

    await expect(submit(input({ website: 'https://spam.test', captchaToken: 'tok' }))).resolves.toEqual({
      accepted: true,
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(consumeMock).not.toHaveBeenCalled()
  })
})
