// tests/email-screening/verify-signup-hook.test.ts
// The live-hook check script, with a mocked fetch: nothing leaves the machine.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMAIL_SCREENING_MESSAGES, SIGNUP_CAP_MESSAGE } from '@/lib/signup-messages'
import { DISPOSABLE_MESSAGE, parseArgs, report, runChecks } from '@/tests/scripts/verify-signup-hook'

const ANON_KEY = 'anon-key-that-must-never-be-printed'
const APP = 'https://app.example'
const SUPABASE = 'https://proj.supabase.co'

const fetchImpl = vi.fn<typeof fetch>()
const options = (extra: Record<string, unknown> = {}) => ({
  appUrl: APP,
  supabaseUrl: SUPABASE,
  anonKey: ANON_KEY,
  fetchImpl,
  ...extra,
})

/** Answers by URL: the hook endpoint vs Supabase sign-up. */
function respond({ hook = 401, signup }: { hook?: number; signup: (email: string) => Response }) {
  fetchImpl.mockImplementation(async (input, init) => {
    const url = String(input)
    if (url.startsWith(APP)) return new Response('{"error":"Invalid signature"}', { status: hook })
    const { email } = JSON.parse(String(init?.body))
    return signup(email)
  })
}

const hookRejection = (message: string) =>
  new Response(JSON.stringify({ code: 400, error_code: 'unexpected_failure', msg: message }), { status: 400 })

beforeEach(() => {
  fetchImpl.mockReset()
})

describe('runChecks', () => {
  it('passes when the hook refuses unsigned calls and disposable sign-ups', async () => {
    respond({ signup: () => hookRejection(DISPOSABLE_MESSAGE) })

    const [unsigned, disposable, real] = await runChecks(options())

    expect(unsigned.status).toBe('PASS')
    expect(disposable.status).toBe('PASS')
    expect(real.status).toBe('SKIP')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('posts unsigned to the hook path without following redirects', async () => {
    respond({ signup: () => hookRejection(DISPOSABLE_MESSAGE) })
    await runChecks(options())

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toBe(`${APP}/api/auth/hooks/before-user-created`)
    expect(init?.method).toBe('POST')
    expect(init?.redirect).toBe('manual')
    expect(new Headers(init?.headers).has('webhook-signature')).toBe(false)
  })

  it('signs up a random mailinator address through the Supabase REST API', async () => {
    respond({ signup: () => hookRejection(DISPOSABLE_MESSAGE) })
    await runChecks(options({ captchaToken: 'turnstile-token' }))

    const [url, init] = fetchImpl.mock.calls[1]
    expect(String(url)).toBe(`${SUPABASE}/auth/v1/signup`)
    expect(new Headers(init?.headers).get('apikey')).toBe(ANON_KEY)
    const body = JSON.parse(String(init?.body))
    expect(body.email).toMatch(/^hook-check-[0-9a-f]{12}@mailinator\.com$/)
    expect(body.password.length).toBeGreaterThan(20)
    expect(body.gotrue_meta_security).toEqual({ captcha_token: 'turnstile-token' })
  })

  it.each([
    [500, 'SUPABASE_AUTH_HOOK_SECRET'],
    [404, 'Deploy main'],
    [307, 'redirect'],
    [200, 'Expected 401'],
  ])('fails the unsigned check on %i with a hint', async (status, hint) => {
    respond({ hook: status, signup: () => hookRejection(DISPOSABLE_MESSAGE) })
    const [unsigned] = await runChecks(options())
    expect(unsigned.status).toBe('FAIL')
    expect(unsigned.next).toContain(hint)
  })

  it.each([
    ['an accepted sign-up', () => new Response('{"id":"u1"}', { status: 200 }), 'not enabled'],
    ['a CAPTCHA refusal', () => new Response('{"error_code":"captcha_failed","msg":"captcha protection: request disallowed"}', { status: 400 }), '--captcha-token'],
    ['a generic hook error', () => new Response('{"msg":"Unexpected status code returned from hook: 403"}', { status: 500 }), 'secret'],
    ['another message', () => hookRejection(EMAIL_SCREENING_MESSAGES.no_mail_servers), 'Supabase Auth logs'],
  ])('fails the disposable check on %s with a hint', async (_label, signup, hint) => {
    respond({ signup })
    const [, disposable] = await runChecks(options())
    expect(disposable.status).toBe('FAIL')
    expect(disposable.next).toContain(hint)
  })

  it('reports network errors as FAIL instead of throwing', async () => {
    fetchImpl.mockRejectedValue(new TypeError('fetch failed'))
    const results = await runChecks(options({ createRealUser: true }))
    expect(results.map((result) => result.status)).toEqual(['FAIL', 'FAIL', 'FAIL'])
  })

  it('creates a real user only with createRealUser, at a trusted domain or the given address', async () => {
    respond({
      signup: (email) => (email.endsWith('@mailinator.com') ? hookRejection(DISPOSABLE_MESSAGE) : new Response('{"id":"u1"}')),
    })

    const [, , real] = await runChecks(options({ createRealUser: true }))
    expect(real.status).toBe('PASS')
    expect(real.next).toContain('Delete this test user')
    expect(JSON.parse(String(fetchImpl.mock.calls[2][1]?.body)).email).toMatch(/^hook-check-[0-9a-f]{16}@gmail\.com$/)

    fetchImpl.mockClear()
    await runChecks(options({ createRealUser: true, realUserEmail: 'maz+hooktest@example.com' }))
    expect(JSON.parse(String(fetchImpl.mock.calls[2][1]?.body)).email).toBe('maz+hooktest@example.com')
  })

  it('names the network cap when it blocks the real sign-up', async () => {
    respond({
      signup: (email) => hookRejection(email.endsWith('@mailinator.com') ? DISPOSABLE_MESSAGE : SIGNUP_CAP_MESSAGE),
    })
    const [, , real] = await runChecks(options({ createRealUser: true }))
    expect(real.status).toBe('FAIL')
    expect(real.next).toContain('SIGNUP_IP_LIMIT_ENABLED')
  })
})

describe('report', () => {
  it('prints one line per check, never the key, and exits 1 on any FAIL', async () => {
    respond({ hook: 500, signup: () => new Response('{"msg":"nope"}', { status: 400 }) })
    const log = { log: vi.fn() }

    const code = report(await runChecks(options({ createRealUser: true })), log)

    const printed = log.log.mock.calls.flat().join('\n')
    expect(code).toBe(1)
    expect(printed).toMatch(/^FAIL {2}Hook endpoint refuses unsigned requests/m)
    expect(printed).not.toContain(ANON_KEY)
  })

  it('exits 0 when nothing failed', () => {
    expect(report([{ name: 'a', status: 'PASS', detail: 'ok' }, { name: 'b', status: 'SKIP', detail: '' }], { log: vi.fn() })).toBe(0)
  })
})

describe('parseArgs', () => {
  const env = { APP_URL: APP, SUPABASE_URL: SUPABASE, SUPABASE_ANON_KEY: ANON_KEY }

  it('reads env, with arguments taking precedence', () => {
    expect(parseArgs([], env)).toEqual({
      options: { appUrl: APP, supabaseUrl: SUPABASE, anonKey: ANON_KEY, createRealUser: false, realUserEmail: undefined, captchaToken: undefined },
    })
    const parsed = parseArgs(['--app-url', 'https://other.example', '--create-real-user', '--email', 'a@b.example'], env)
    expect('options' in parsed && parsed.options).toMatchObject({ appUrl: 'https://other.example', createRealUser: true, realUserEmail: 'a@b.example' })
  })

  it('falls back to the NEXT_PUBLIC_ Supabase names', () => {
    const parsed = parseArgs([], { APP_URL: APP, NEXT_PUBLIC_SUPABASE_URL: SUPABASE, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ANON_KEY })
    expect('options' in parsed && parsed.options.anonKey).toBe(ANON_KEY)
  })

  it.each([
    [[], { ...env, APP_URL: undefined }, 'APP_URL'],
    [[], { ...env, SUPABASE_ANON_KEY: undefined }, 'SUPABASE_ANON_KEY'],
    [['--app-url'], env, 'needs a value'],
    [['--bogus'], env, 'unknown argument'],
    [['--app-url', 'http://app.example'], env, 'https://'],
    [['--email', 'a@b.example'], env, 'only applies'],
  ])('rejects %j', (argv, environment, error) => {
    const parsed = parseArgs(argv, environment)
    expect('error' in parsed && parsed.error).toContain(error)
    expect(JSON.stringify(parsed)).not.toContain(ANON_KEY)
  })

  it('allows http for localhost', () => {
    expect('options' in parseArgs(['--app-url', 'http://localhost:3000'], env)).toBe(true)
  })
})

describe('messages', () => {
  it('uses the same disposable message as the app', () => {
    expect(DISPOSABLE_MESSAGE).toBe(EMAIL_SCREENING_MESSAGES.disposable)
  })
})
