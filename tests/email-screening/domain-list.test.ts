// tests/email-screening/domain-list.test.ts
// The list validator and the prebuild refresh script, with a mocked fetch and
// a temp directory: the committed list is never touched.

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MIN_ENTRIES, PROTECTED_DOMAINS, validateDomainList } from '@/scripts/lib/validate-domain-list.mjs'
import { DOMAINS_URL, updateDomains } from '@/scripts/update-domains.mjs'

const makeList = (count: number, extra: unknown[] = []) => [
  ...Array.from({ length: count }, (_, i) => `burner-${i}.example`),
  ...extra,
]

describe('validateDomainList', () => {
  it('accepts a plausible list', () => {
    const list = makeList(MIN_ENTRIES)
    expect(validateDomainList(list, MIN_ENTRIES)).toEqual({ ok: true, domains: list })
  })

  it.each([
    ['not an array', { domains: [] }, 0, 'not a JSON array'],
    ['too small', makeList(MIN_ENTRIES - 1), 0, 'expected at least'],
    ['shrunk by more than 10%', makeList(60_000), 70_000, 'shrank'],
    ['a non-string entry', makeList(MIN_ENTRIES, [42]), 0, 'invalid entry'],
    ['an uppercase entry', makeList(MIN_ENTRIES, ['Burner.example']), 0, 'invalid entry'],
    ['a wildcard entry', makeList(MIN_ENTRIES, ['*.burner.example']), 0, 'invalid entry'],
    ['a trailing dot', makeList(MIN_ENTRIES, ['burner.example.']), 0, 'invalid entry'],
    ['a protected provider', makeList(MIN_ENTRIES, ['outlook.com']), 0, 'protected domain outlook.com'],
    ['a shared suffix', makeList(MIN_ENTRIES, ['co.uk']), 0, 'protected domain co.uk'],
  ])('rejects %s', (_label, list, committed, error) => {
    const result = validateDomainList(list, committed)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toContain(error)
  })

  it('allows a shrink of exactly 10%', () => {
    expect(validateDomainList(makeList(63_000), 70_000).ok).toBe(true)
  })

  it('protects every trusted provider used by screening', async () => {
    const { TRUSTED_EMAIL_PROVIDERS } = await import('@/lib/email-screening')
    for (const domain of TRUSTED_EMAIL_PROVIDERS) expect(PROTECTED_DOMAINS.has(domain)).toBe(true)
  })

  it('passes the committed list', async () => {
    const committed = JSON.parse(await fs.readFile(path.resolve('lib/data/disposable-domains.json'), 'utf8'))
    expect(validateDomainList(committed, committed.length).ok).toBe(true)
  })
})

describe('updateDomains', () => {
  let dir: string
  let outputFile: string
  const log = { log: vi.fn(), warn: vi.fn(), error: vi.fn() }
  const fetchImpl = vi.fn<typeof fetch>()
  const run = () => updateDomains({ outputFile, fetchImpl, log })
  const COMMITTED = JSON.stringify(makeList(MIN_ENTRIES + 1000))

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'domains-'))
    outputFile = path.join(dir, 'disposable-domains.json')
    vi.clearAllMocks()
    fetchImpl.mockReset()
  })
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('downloads the generic list (not the strict one) with a timeout', async () => {
    fetchImpl.mockResolvedValue(new Response(JSON.stringify(makeList(MIN_ENTRIES))))
    await run()
    expect(DOMAINS_URL).toBe('https://raw.githubusercontent.com/disposable/disposable-email-domains/master/domains.json')
    expect(fetchImpl.mock.calls[0][0]).toBe(DOMAINS_URL)
    expect(fetchImpl.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
  })

  it('replaces the list with upstream bytes and leaves no temp file', async () => {
    await fs.writeFile(outputFile, COMMITTED)
    const fresh = JSON.stringify(makeList(MIN_ENTRIES + 2000))
    fetchImpl.mockResolvedValue(new Response(fresh))

    await expect(run()).resolves.toBe(0)
    expect(await fs.readFile(outputFile, 'utf8')).toBe(fresh)
    expect(await fs.readdir(dir)).toEqual(['disposable-domains.json'])
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['a timeout', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
    ['a 404', () => Promise.resolve(new Response('Not Found', { status: 404 }))],
    ['a 500', () => Promise.resolve(new Response('oops', { status: 500 }))],
    ['invalid JSON', () => Promise.resolve(new Response('<html>'))],
    ['a too-small list', () => Promise.resolve(new Response(JSON.stringify(makeList(10))))],
    ['a list with gmail.com', () => Promise.resolve(new Response(JSON.stringify(makeList(MIN_ENTRIES + 1000, ['gmail.com']))))],
  ])('keeps the committed copy and exits 0 on %s', async (_label, respond) => {
    await fs.writeFile(outputFile, COMMITTED)
    fetchImpl.mockImplementation(respond)

    await expect(run()).resolves.toBe(0)
    expect(await fs.readFile(outputFile, 'utf8')).toBe(COMMITTED)
    expect(log.warn).toHaveBeenCalledOnce()
  })

  it('exits 1 when the download fails and there is no usable copy', async () => {
    await fs.writeFile(outputFile, 'garbage')
    fetchImpl.mockRejectedValue(new TypeError('fetch failed'))

    await expect(run()).resolves.toBe(1)
    expect(log.error).toHaveBeenCalledOnce()
  })
})
