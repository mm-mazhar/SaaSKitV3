// tests/contact/shared-rate-limit.test.ts
// The shared limiter (lib/rate-limit.ts) used by invites and sign-in. The
// Postgres suite is skipped unless CONTACT_TEST_DATABASE_URL is set; see
// docs/rate-limiting.md.

import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { consumeRateLimit, getRateLimitSecret, refundRateLimit, type RateLimitRule } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/request-ip'

const DATABASE_URL = process.env.CONTACT_TEST_DATABASE_URL
const SECRET = 'shared-rate-limit-test-secret'

// Every test TRUNCATEs the table, so refuse to touch anything but the
// throwaway scratch database, whatever the env var says.
function assertScratchDatabase(url: string) {
  const { hostname, port, pathname } = new URL(url)
  if (hostname !== '127.0.0.1' || port !== '55439' || pathname !== '/retention_test') {
    throw new Error(
      `CONTACT_TEST_DATABASE_URL must point at 127.0.0.1:55439/retention_test, got ${hostname}:${port}${pathname}`
    )
  }
}

describe('getRateLimitSecret', () => {
  it('prefers RATE_LIMIT_SECRET, then CONTACT_RATE_LIMIT_SECRET, then CRON_SECRET', () => {
    vi.stubEnv('RATE_LIMIT_SECRET', '')
    vi.stubEnv('CONTACT_RATE_LIMIT_SECRET', '')
    vi.stubEnv('CRON_SECRET', '')
    expect(getRateLimitSecret()).toBeFalsy()

    vi.stubEnv('CRON_SECRET', 'cron')
    expect(getRateLimitSecret()).toBe('cron')
    vi.stubEnv('CONTACT_RATE_LIMIT_SECRET', 'contact')
    expect(getRateLimitSecret()).toBe('contact')
    vi.stubEnv('RATE_LIMIT_SECRET', 'shared')
    expect(getRateLimitSecret()).toBe('shared')
  })
})

describe('getClientIp', () => {
  const headers = new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' })

  it('uses the first x-forwarded-for entry on Vercel', () => {
    vi.stubEnv('VERCEL', '1')
    expect(getClientIp(headers)).toBe('203.0.113.5')
    expect(getClientIp(new Headers())).toBe('unknown')
  })

  it("ignores the client-controlled header elsewhere and returns 'local'", () => {
    vi.stubEnv('VERCEL', '')
    expect(getClientIp(headers)).toBe('local')
  })
})

describe.skipIf(!DATABASE_URL)('consumeRateLimit (Postgres)', () => {
  let pool: Pool
  let db: PrismaClient

  beforeAll(() => {
    assertScratchDatabase(DATABASE_URL!)
    pool = new Pool({ connectionString: DATABASE_URL, max: 10 })
    db = new PrismaClient({ adapter: new PrismaPg(pool) })
  })

  afterAll(async () => {
    await db?.$disconnect()
    await pool?.end()
  })

  beforeEach(async () => {
    await db.$executeRawUnsafe('TRUNCATE "RateLimit"')
  })

  const T0 = new Date('2026-12-17T10:00:00Z')
  const at = (seconds: number) => new Date(T0.getTime() + seconds * 1000)
  const rule = (key: string, max = 1, windowMs = 60_000): RateLimitRule => ({ key, max, windowMs })

  it('admits exactly 1 of 8 concurrent attempts with max 1', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => consumeRateLimit(db, rule('invite:org-1:user-1'), SECRET, T0))
    )

    expect(results.filter((r) => r.allowed)).toHaveLength(1)
    expect(results.filter((r) => !r.allowed)).toHaveLength(7)
    expect(await db.rateLimit.count()).toBe(1)
  })

  it('admits exactly max of many concurrent attempts, so no update is lost', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => consumeRateLimit(db, rule('signin-ip:local', 3), SECRET, T0))
    )

    expect(results.filter((r) => r.allowed)).toHaveLength(3)
    const [row] = await db.rateLimit.findMany()
    expect(row.count).toBe(20)
  })

  it('counts retryAfterSeconds from the first attempt, and rejections do not extend the window', async () => {
    expect(await consumeRateLimit(db, rule('invite:org-1:user-1'), SECRET, T0)).toEqual({ allowed: true })

    expect(await consumeRateLimit(db, rule('invite:org-1:user-1'), SECRET, at(20))).toEqual({
      allowed: false,
      retryAfterSeconds: 40,
    })
    expect(await consumeRateLimit(db, rule('invite:org-1:user-1'), SECRET, at(59.2))).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    })
  })

  it('opens a fresh window once the old one expires and sweeps expired rows', async () => {
    const r = rule('signin-email:a@test.dev', 2)
    expect((await consumeRateLimit(db, r, SECRET, T0)).allowed).toBe(true)
    expect((await consumeRateLimit(db, r, SECRET, at(10))).allowed).toBe(true)
    expect((await consumeRateLimit(db, r, SECRET, at(30))).allowed).toBe(false)
    await consumeRateLimit(db, rule('other-bucket'), SECRET, at(5))

    // The window ends exactly at T0 + 60s.
    expect(await consumeRateLimit(db, r, SECRET, at(60))).toEqual({ allowed: true })
    expect(await consumeRateLimit(db, r, SECRET, at(61))).toEqual({ allowed: true })
    expect(await consumeRateLimit(db, r, SECRET, at(62))).toEqual({ allowed: false, retryAfterSeconds: 58 })

    // other-bucket expired at T0 + 65s and is removed by the next check.
    await consumeRateLimit(db, rule('third-bucket'), SECRET, at(70))
    expect(await db.rateLimit.count()).toBe(2)
  })

  it('keeps separate keys independent and never stores the raw key text', async () => {
    const keys = ['signin-ip:198.51.100.7', 'signin-email:private.person@visitor.test', 'invite:org-9:user-9']
    for (const key of keys) {
      expect((await consumeRateLimit(db, rule(key), SECRET, T0)).allowed).toBe(true)
    }
    expect((await consumeRateLimit(db, rule(keys[0]), SECRET, T0)).allowed).toBe(false)
    expect((await consumeRateLimit(db, rule('signin-ip:198.51.100.8'), SECRET, T0)).allowed).toBe(true)

    const rows = await db.rateLimit.findMany()
    expect(rows).toHaveLength(4)
    const dump = JSON.stringify(rows)
    for (const row of rows) expect(row.key).toMatch(/^[0-9a-f]{64}$/)
    for (const fragment of ['198.51.100', 'private.person', 'org-9', 'signin', 'invite']) {
      expect(dump).not.toContain(fragment)
    }
  })

  it('frees the bucket on refund without touching other buckets', async () => {
    const r = rule('invite:org-1:user-1')
    await consumeRateLimit(db, r, SECRET, T0)
    await consumeRateLimit(db, rule('invite:org-1:user-2'), SECRET, T0)
    expect((await consumeRateLimit(db, r, SECRET, at(5))).allowed).toBe(false)

    await refundRateLimit(db, r, SECRET)

    expect(await consumeRateLimit(db, r, SECRET, at(6))).toEqual({ allowed: true })
    expect((await consumeRateLimit(db, rule('invite:org-1:user-2'), SECRET, at(6))).allowed).toBe(false)
  })
})
