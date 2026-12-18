// tests/contact/turnstile.test.ts
// Cloudflare is never called: fetch is mocked throughout.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { isContactCaptchaEnabled, verifyTurnstileToken } from '@/lib/turnstile'

const SECRET = '0x4AAAAAAA-test-secret-do-not-log'

function cloudflare(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
}

function sentForm(fetchImpl: ReturnType<typeof cloudflare>) {
  const [url, init] = fetchImpl.mock.calls[0]
  return { url, form: init?.body as URLSearchParams }
}

afterEach(() => vi.restoreAllMocks())

describe('verifyTurnstileToken', () => {
  it('passes when Cloudflare reports success, sending secret, token and IP', async () => {
    const fetchImpl = cloudflare({ success: true })

    await expect(verifyTurnstileToken('tok', SECRET, '203.0.113.7', { fetchImpl })).resolves.toBe('passed')

    const { url, form } = sentForm(fetchImpl)
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    expect(form.get('secret')).toBe(SECRET)
    expect(form.get('response')).toBe('tok')
    expect(form.get('remoteip')).toBe('203.0.113.7')
  })

  it.each(['local', 'unknown', ''])('omits remoteip for %j', async (ip) => {
    const fetchImpl = cloudflare({ success: true })
    await verifyTurnstileToken('tok', SECRET, ip, { fetchImpl })
    expect(sentForm(fetchImpl).form.has('remoteip')).toBe(false)
  })

  it('sends an IPv6 remoteip', async () => {
    const fetchImpl = cloudflare({ success: true })
    await verifyTurnstileToken('tok', SECRET, '2001:db8::1', { fetchImpl })
    expect(sentForm(fetchImpl).form.get('remoteip')).toBe('2001:db8::1')
  })

  it.each(['invalid-input-response', 'timeout-or-duplicate'])('fails for %s', async (code) => {
    const fetchImpl = cloudflare({ success: false, 'error-codes': [code] })
    await expect(verifyTurnstileToken('tok', SECRET, 'local', { fetchImpl })).resolves.toBe('failed')
  })

  it.each([
    ['HTTP 503', () => cloudflare({}, 503)],
    ['a network error', () => vi.fn<typeof fetch>(async () => { throw new TypeError('fetch failed') })],
    ['invalid-input-secret', () => cloudflare({ success: false, 'error-codes': ['invalid-input-secret'] })],
    ['missing-input-secret', () => cloudflare({ success: false, 'error-codes': ['missing-input-secret'] })],
    ['internal-error', () => cloudflare({ success: false, 'error-codes': ['internal-error'] })],
  ])('is unavailable on %s, and never logs the secret or token', async (_label, make) => {
    const logged: unknown[] = []
    vi.spyOn(console, 'error').mockImplementation((...args) => void logged.push(...args))

    await expect(verifyTurnstileToken('secret-token-value', SECRET, 'local', { fetchImpl: make() })).resolves.toBe(
      'unavailable'
    )

    expect(logged.length).toBeGreaterThan(0)
    const output = logged.map(String).join(' ')
    expect(output).not.toContain(SECRET)
    expect(output).not.toContain('secret-token-value')
  })

  it('names the error codes in the configuration log', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    await verifyTurnstileToken('tok', SECRET, 'local', {
      fetchImpl: cloudflare({ success: false, 'error-codes': ['invalid-input-secret'] }),
    })
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('invalid-input-secret'))
  })

  it('is unavailable when Cloudflare does not answer in time', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const hang = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
        })
    )
    await expect(verifyTurnstileToken('tok', SECRET, 'local', { fetchImpl: hang, timeoutMs: 20 })).resolves.toBe(
      'unavailable'
    )
  })
})

describe('isContactCaptchaEnabled', () => {
  it.each([
    ['', '', false],
    ['site', '', false],
    ['', 'secret', false],
    ['  ', 'secret', false],
    ['site', 'secret', true],
  ])('site key %j, secret %j -> %s', (siteKey, secret, enabled) => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY', siteKey)
    vi.stubEnv('TURNSTILE_CONTACT_SECRET_KEY', secret)
    expect(isContactCaptchaEnabled()).toBe(enabled)
  })
})
