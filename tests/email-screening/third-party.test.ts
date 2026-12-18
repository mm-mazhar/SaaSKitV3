// tests/email-screening/third-party.test.ts
// tempmailcheck.com lookups with a mocked fetch: no real network.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isThirdPartyCheckEnabled, lookupDisposableDomain, resetThirdPartyPause } from '@/lib/email-third-party'

const KEY = 'tmc_test_key_1234567890'
const NOW = 1_800_000_000_000
const MINUTE = 60_000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const fetchImpl = vi.fn<typeof fetch>()
const lookup = (domain: string, now = NOW) => lookupDisposableDomain(domain, { fetchImpl, now })

beforeEach(() => {
  resetThirdPartyPause()
  fetchImpl.mockReset()
  vi.stubEnv('TEMPMAILCHECK_API_KEY', KEY)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('isThirdPartyCheckEnabled', () => {
  it('needs both the switch and a key', () => {
    expect(isThirdPartyCheckEnabled()).toBe(false)
    vi.stubEnv('EMAIL_THIRD_PARTY_CHECK_ENABLED', 'true')
    expect(isThirdPartyCheckEnabled()).toBe(true)
    vi.stubEnv('TEMPMAILCHECK_API_KEY', '  ')
    expect(isThirdPartyCheckEnabled()).toBe(false)
  })
})

describe('lookupDisposableDomain', () => {
  it('sends the key in the X-API-Key header, never in the URL', async () => {
    fetchImpl.mockResolvedValue(json({ disposable: false, verdict: 'legit' }))

    await lookup('example.com')

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.tempmailcheck.com/v1/domain?domain=example.com')
    expect(String(url)).not.toContain(KEY)
    expect(new Headers(init?.headers).get('X-API-Key')).toBe(KEY)
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it.each([
    [{ disposable: true, verdict: 'disposable' }, 'disposable'],
    [{ verdict: 'disposable' }, 'disposable'],
    [{ disposable: false, verdict: 'legit' }, 'ok'],
    [{ disposable: false, verdict: 'risky' }, 'ok'],
    [{ disposable: false, verdict: 'undeliverable' }, 'ok'],
    [{ verdict: 'legit' }, 'unknown'],
    [{}, 'unknown'],
    [null, 'unknown'],
  ])('%j -> %s', async (body, verdict) => {
    fetchImpl.mockResolvedValue(json(body))
    await expect(lookup('example.com')).resolves.toBe(verdict)
  })

  it('unknown without a key, without calling out', async () => {
    vi.stubEnv('TEMPMAILCHECK_API_KEY', '')
    await expect(lookup('example.com')).resolves.toBe('unknown')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['a timeout', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
    ['a 500', () => Promise.resolve(new Response('oops', { status: 500 }))],
    ['a 422', () => Promise.resolve(json({ status: 422, error: 'Invalid domain format.' }, 422))],
    ['a non-JSON body', () => Promise.resolve(new Response('<html>', { status: 200 }))],
  ])('unknown on %s', async (_label, respond) => {
    fetchImpl.mockImplementation(respond)
    await expect(lookup('example.com')).resolves.toBe('unknown')
  })

  it.each([402, 429])('pauses every call for 5 minutes after a %i', async (status) => {
    fetchImpl.mockResolvedValue(json({ status, error: 'limit' }, status))
    await expect(lookup('a.example')).resolves.toBe('unknown')

    fetchImpl.mockResolvedValue(json({ disposable: true }))
    await expect(lookup('b.example', NOW + 5 * MINUTE - 1)).resolves.toBe('unknown')
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    await expect(lookup('b.example', NOW + 5 * MINUTE)).resolves.toBe('disposable')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('pauses for 1 hour after a 401 and logs an error without the key', async () => {
    fetchImpl.mockResolvedValue(json({ status: 401, error: 'Invalid API key' }, 401))
    await expect(lookup('a.example')).resolves.toBe('unknown')

    await expect(lookup('b.example', NOW + 59 * MINUTE)).resolves.toBe('unknown')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await lookup('b.example', NOW + 60 * MINUTE)
    expect(fetchImpl).toHaveBeenCalledTimes(2)

    const logged = vi.mocked(console.error).mock.calls.flat().join(' ')
    expect(logged).toContain('401')
    expect(logged).not.toContain(KEY)
  })

  it('never logs the key or the request URL', async () => {
    for (const status of [401, 402, 429, 500]) {
      resetThirdPartyPause()
      fetchImpl.mockResolvedValue(new Response('x', { status }))
      await lookup('example.com')
    }
    const logged = [...vi.mocked(console.error).mock.calls, ...vi.mocked(console.warn).mock.calls].flat().join(' ')
    expect(logged).not.toContain(KEY)
    expect(logged).not.toContain('api.tempmailcheck.com')
  })
})
