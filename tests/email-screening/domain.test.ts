// tests/email-screening/domain.test.ts
// Pure helpers: domain normalisation, list matching, IP buckets, env flags and
// the known-message check for the auth error page.

import { describe, expect, it, vi } from 'vitest'
import { getEmailDomain, isDisposableDomain, isDisposableEmail } from '@/lib/email-validator'
import { ipBucket, isIpAddress } from '@/lib/ip-bucket'
import { envFlag, signUpLimit } from '@/lib/rate-limit-config'
import { EMAIL_SCREENING_MESSAGES, knownSignupRejection, SIGNUP_CAP_MESSAGE } from '@/lib/signup-messages'

describe('getEmailDomain', () => {
  it.each([
    ['  Ada@Example.COM ', 'example.com'],
    ['ada@example.com.', 'example.com'],
    ['ada@example.com...', 'example.com'],
    ['"a@b"@example.com', 'example.com'],
    ['ada@bücher.de', 'xn--bcher-kva.de'],
  ])('%j -> %s', (email, domain) => {
    expect(getEmailDomain(email)).toBe(domain)
  })

  it.each(['', 'no-at-sign', '@example.com', 'ada@', 'ada@.', '   '])('%j -> null', (email) => {
    expect(getEmailDomain(email)).toBeNull()
  })
})

describe('isDisposableDomain', () => {
  it('matches a listed domain and every subdomain of it', () => {
    expect(isDisposableDomain('mailinator.com')).toBe(true)
    expect(isDisposableDomain('inbox.mailinator.com')).toBe(true)
    expect(isDisposableDomain('a.b.mailinator.com')).toBe(true)
  })

  it('does not match look-alikes or unrelated domains', () => {
    expect(isDisposableDomain('mailinator.company.example')).toBe(false)
    expect(isDisposableDomain('mailinator.com.example.org')).toBe(false)
    expect(isDisposableDomain('example.com')).toBe(false)
  })

  it('never tests the bare TLD', async () => {
    vi.resetModules()
    vi.doMock('@/lib/data/disposable-domains.json', () => ({ default: ['com', 'tk'] }))
    const fresh = await import('@/lib/email-validator')
    expect(fresh.isDisposableDomain('example.com')).toBe(false)
    expect(fresh.isDisposableDomain('com')).toBe(false)
    expect(fresh.isDisposableDomain('free.tk')).toBe(false)
    vi.doUnmock('@/lib/data/disposable-domains.json')
  })

  it('keeps isDisposableEmail working on whole addresses', () => {
    expect(isDisposableEmail('  someone@Sub.Mailinator.com ')).toBe(true)
    expect(isDisposableEmail('someone@gmail.com')).toBe(false)
    expect(isDisposableEmail('mailinator.com')).toBe(false)
  })
})

describe('ipBucket', () => {
  it.each([
    ['203.0.113.9', '203.0.113.9'],
    ['local', 'local'],
    ['unknown', 'unknown'],
    ['::ffff:203.0.113.9', '203.0.113.9'],
    ['::FFFF:203.0.113.9', '203.0.113.9'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:0db8:0001:0002::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['fe80::1:2:3:4', 'fe80:0:0:0::/64'],
  ])('%s -> %s', (ip, bucket) => {
    expect(ipBucket(ip)).toBe(bucket)
  })

  it('puts every address in one /64 in the same bucket', () => {
    expect(ipBucket('2001:db8:1:2::1')).toBe(ipBucket('2001:db8:1:2:ffff:ffff:ffff:ffff'))
    expect(ipBucket('2001:db8:1:2::1')).not.toBe(ipBucket('2001:db8:1:3::1'))
  })

  it('recognises IP literals only', () => {
    expect(isIpAddress('203.0.113.9')).toBe(true)
    expect(isIpAddress('2001:db8::1')).toBe(true)
    expect(isIpAddress('local')).toBe(false)
    expect(isIpAddress('203.0.113.9:443')).toBe(false)
  })
})

describe('envFlag and signUpLimit', () => {
  it.each([
    ['true', true],
    ['TRUE', true],
    ['1', true],
    ['false', false],
    ['False', false],
    ['0', false],
  ])('%s -> %s', (raw, value) => {
    vi.stubEnv('SOME_FLAG', raw)
    expect(envFlag('SOME_FLAG', !value)).toBe(value)
  })

  it('logs and uses the fallback for anything else', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('SOME_FLAG', 'yes')
    expect(envFlag('SOME_FLAG', true)).toBe(true)
    expect(error).toHaveBeenCalledOnce()
    error.mockRestore()
  })

  it('defaults the sign-up cap to 10 a day, on', () => {
    expect(signUpLimit()).toEqual({ enabled: true, max: 10, windowMs: 86_400_000 })
  })

  it('never disables the cap on a typo', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('SIGNUP_LIMIT_PER_IP_PER_DAY', '1O')
    vi.stubEnv('SIGNUP_IP_LIMIT_ENABLED', 'flase')
    expect(signUpLimit()).toMatchObject({ enabled: true, max: 10 })
    error.mockRestore()
  })
})

describe('knownSignupRejection', () => {
  // Supabase puts the hook message in the hash encoded twice.
  const hashFor = (message: string) =>
    `#error=access_denied&error_code=422&error_description=${encodeURIComponent(encodeURIComponent(message))}`

  it.each([...Object.values(EMAIL_SCREENING_MESSAGES), SIGNUP_CAP_MESSAGE])('shows our message: %s', (message) => {
    expect(knownSignupRejection(hashFor(message))).toBe(message)
  })

  it('accepts single encoding and +-encoded spaces too', () => {
    const message = EMAIL_SCREENING_MESSAGES.disposable
    expect(knownSignupRejection(`#error_description=${encodeURIComponent(message)}`)).toBe(message)
    expect(knownSignupRejection(`#error_description=${encodeURIComponent(message).replace(/%20/g, '+')}`)).toBe(message)
  })

  it.each([
    '',
    '#',
    '#error=access_denied',
    `#error_description=${encodeURIComponent('Your account is locked. Call +1 555 0100 to unlock it.')}`,
    `#error_description=${encodeURIComponent(`${SIGNUP_CAP_MESSAGE} Call +1 555 0100.`)}`,
    '#error_description=%E0%A4%A',
  ])('ignores anything else: %j', (hash) => {
    expect(knownSignupRejection(hash)).toBeNull()
  })
})
