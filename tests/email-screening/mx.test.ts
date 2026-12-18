// tests/email-screening/mx.test.ts
// The MX check with a mocked resolver: no real DNS.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const dns = vi.hoisted(() => ({
  resolveMx: vi.fn(),
  resolve4: vi.fn(),
  resolve6: vi.fn(),
  options: [] as unknown[],
}))
vi.mock('node:dns/promises', () => ({
  Resolver: class {
    constructor(options: unknown) {
      dns.options.push(options)
    }
    resolveMx = dns.resolveMx
    resolve4 = dns.resolve4
    resolve6 = dns.resolve6
  },
}))

const { clearMailServerCache, hasMailServers, isMailServerCheckEnabled } = await import('@/lib/email-mx')

const dnsError = (code: string) => Object.assign(new Error(code), { code })
const NOW = 1_800_000_000_000
const MINUTE = 60_000

beforeEach(() => {
  clearMailServerCache()
  vi.clearAllMocks()
  dns.options.length = 0
  dns.resolve4.mockRejectedValue(dnsError('ENODATA'))
  dns.resolve6.mockRejectedValue(dnsError('ENODATA'))
})

describe('hasMailServers', () => {
  it('uses a 1.5 s timeout and a single try', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.example.com', priority: 10 }])
    await hasMailServers('example.com', NOW)
    expect(dns.options).toEqual([{ timeout: 1500, tries: 1 }])
  })

  it('yes when MX records exist', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.example.com', priority: 10 }])
    await expect(hasMailServers('example.com', NOW)).resolves.toBe('yes')
  })

  it('no when the domain does not exist', async () => {
    dns.resolveMx.mockRejectedValue(dnsError('ENOTFOUND'))
    await expect(hasMailServers('nope.example', NOW)).resolves.toBe('no')
  })

  it('no for a null MX (RFC 7505)', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: '', priority: 0 }])
    await expect(hasMailServers('nullmx.example', NOW)).resolves.toBe('no')
    dns.resolveMx.mockResolvedValue([{ exchange: '.', priority: 0 }])
    await expect(hasMailServers('nullmx2.example', NOW)).resolves.toBe('no')
  })

  it('falls back to A, then AAAA, when there is no MX', async () => {
    dns.resolveMx.mockRejectedValue(dnsError('ENODATA'))
    dns.resolve4.mockResolvedValue(['203.0.113.9'])
    await expect(hasMailServers('a-only.example', NOW)).resolves.toBe('yes')
    expect(dns.resolve6).not.toHaveBeenCalled()

    dns.resolve4.mockRejectedValue(dnsError('ENODATA'))
    dns.resolve6.mockResolvedValue(['2001:db8::1'])
    await expect(hasMailServers('aaaa-only.example', NOW)).resolves.toBe('yes')
  })

  it('no when there is no MX, A or AAAA', async () => {
    dns.resolveMx.mockRejectedValue(dnsError('ENODATA'))
    await expect(hasMailServers('bare.example', NOW)).resolves.toBe('no')
  })

  it.each(['ETIMEOUT', 'ESERVFAIL', 'ECONNREFUSED', 'EREFUSED'])('unknown on %s', async (code) => {
    dns.resolveMx.mockRejectedValue(dnsError(code))
    await expect(hasMailServers('flaky.example', NOW)).resolves.toBe('unknown')
  })

  it('unknown when the address fallback times out', async () => {
    dns.resolveMx.mockRejectedValue(dnsError('ENODATA'))
    dns.resolve4.mockRejectedValue(dnsError('ETIMEOUT'))
    await expect(hasMailServers('slow.example', NOW)).resolves.toBe('unknown')
  })
})

describe('mail-server cache', () => {
  it('keeps yes for 6 hours', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.example.com', priority: 10 }])
    await hasMailServers('example.com', NOW)
    await hasMailServers('example.com', NOW + 6 * 60 * MINUTE - 1)
    expect(dns.resolveMx).toHaveBeenCalledTimes(1)
    await hasMailServers('example.com', NOW + 6 * 60 * MINUTE)
    expect(dns.resolveMx).toHaveBeenCalledTimes(2)
  })

  it('keeps no for 10 minutes', async () => {
    dns.resolveMx.mockRejectedValue(dnsError('ENOTFOUND'))
    await hasMailServers('typo.example', NOW)
    await hasMailServers('typo.example', NOW + 10 * MINUTE - 1)
    expect(dns.resolveMx).toHaveBeenCalledTimes(1)
    await hasMailServers('typo.example', NOW + 10 * MINUTE)
    expect(dns.resolveMx).toHaveBeenCalledTimes(2)
  })

  it('never caches unknown', async () => {
    dns.resolveMx.mockRejectedValueOnce(dnsError('ETIMEOUT'))
    await expect(hasMailServers('flaky.example', NOW)).resolves.toBe('unknown')
    dns.resolveMx.mockResolvedValueOnce([{ exchange: 'mx.flaky.example', priority: 10 }])
    await expect(hasMailServers('flaky.example', NOW)).resolves.toBe('yes')
  })

  it('holds at most 2000 domains, evicting the oldest', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.example.com', priority: 10 }])
    for (let i = 0; i <= 2000; i++) await hasMailServers(`d${i}.example`, NOW)
    expect(dns.resolveMx).toHaveBeenCalledTimes(2001)

    await hasMailServers('d2000.example', NOW)
    expect(dns.resolveMx).toHaveBeenCalledTimes(2001)
    await hasMailServers('d0.example', NOW)
    expect(dns.resolveMx).toHaveBeenCalledTimes(2002)
  })
})

describe('EMAIL_MX_CHECK_ENABLED', () => {
  it('defaults to on and can be switched off', () => {
    expect(isMailServerCheckEnabled()).toBe(true)
    vi.stubEnv('EMAIL_MX_CHECK_ENABLED', 'false')
    expect(isMailServerCheckEnabled()).toBe(false)
  })
})
