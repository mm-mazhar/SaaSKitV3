// tests/contact/rate-limit.db.test.ts
// Runs the real rate limiter against a throwaway Postgres database. Skipped
// unless CONTACT_TEST_DATABASE_URL is set; see docs/contact-form.md.

import { createHmac } from 'node:crypto'
import { ORPCError } from '@orpc/server'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { consumeContactRateLimit } from '@/lib/contact/rate-limit'

const DATABASE_URL = process.env.CONTACT_TEST_DATABASE_URL
const SECRET = 'contact-rate-limit-test-secret'
const HOUR_MS = 3_600_000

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

const hmac = (value: string) => createHmac('sha256', SECRET).update(value).digest('hex')

describe.skipIf(!DATABASE_URL)('consumeContactRateLimit (Postgres)', () => {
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
    await db.$executeRawUnsafe('TRUNCATE "ContactRateLimit"')
  })

  const consume = (ip: string, email: string, now: Date) => consumeContactRateLimit(db, ip, email, SECRET, now)

  async function outcome(promise: Promise<void>): Promise<'ok' | 'limited'> {
    try {
      await promise
      return 'ok'
    } catch (error) {
      if (error instanceof ORPCError && error.code === 'TOO_MANY_REQUESTS') return 'limited'
      throw error
    }
  }

  async function countFor(key: string): Promise<number | null> {
    const row = await db.contactRateLimit.findUnique({ where: { key: hmac(key) } })
    return row?.count ?? null
  }

  it('admits exactly 3 of 8 concurrent submissions from one email across distinct IPs', async () => {
    const now = new Date('2026-12-17T10:15:00Z')

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => outcome(consume(`198.51.100.${i}`, 'Same@Visitor.test', now)))
    )

    expect(results.filter((r) => r === 'ok')).toHaveLength(3)
    expect(results.filter((r) => r === 'limited')).toHaveLength(5)

    const hour = Math.floor(now.getTime() / HOUR_MS)
    const day = Math.floor(now.getTime() / 86_400_000)
    // Rejected attempts roll back, so only the admitted three are counted.
    expect(await countFor(`email:same@visitor.test:${hour}`)).toBe(3)
    expect(await countFor(`total:${day}`)).toBe(3)
  })

  it('applies limits overridden through env', async () => {
    vi.stubEnv('CONTACT_LIMIT_PER_EMAIL_PER_HOUR', '1')
    const now = new Date('2026-12-17T10:15:00Z')

    expect(await outcome(consume('198.51.100.1', 'env@visitor.test', now))).toBe('ok')
    expect(await outcome(consume('198.51.100.2', 'env@visitor.test', now))).toBe('limited')
  })

  it('treats email addresses case-insensitively', async () => {
    const now = new Date('2026-12-17T10:15:00Z')
    const variants = ['a@visitor.test', 'A@visitor.test', 'a@VISITOR.test']
    for (const [i, email] of variants.entries()) {
      expect(await outcome(consume(`198.51.100.${i}`, email, now))).toBe('ok')
    }
    expect(await outcome(consume('198.51.100.250', 'A@Visitor.Test', now))).toBe('limited')
  })

  it('holds the IP limit across different emails', async () => {
    const now = new Date('2026-12-17T10:15:00Z')

    for (let i = 0; i < 5; i++) {
      expect(await outcome(consume('203.0.113.9', `visitor${i}@test.dev`, now))).toBe('ok')
    }
    expect(await outcome(consume('203.0.113.9', 'visitor5@test.dev', now))).toBe('limited')

    const hour = Math.floor(now.getTime() / HOUR_MS)
    expect(await countFor(`ip:203.0.113.9:${hour}`)).toBe(5)
    expect(await countFor(`email:visitor5@test.dev:${hour}`)).toBeNull()
  })

  it('allows submissions again in the next hour and removes expired counters', async () => {
    const now = new Date('2026-12-17T10:15:00Z')
    const nextHour = new Date(now.getTime() + HOUR_MS)
    const hour = Math.floor(now.getTime() / HOUR_MS)

    for (let i = 0; i < 3; i++) {
      expect(await outcome(consume(`192.0.2.${i}`, 'hourly@visitor.test', now))).toBe('ok')
    }
    expect(await outcome(consume('192.0.2.50', 'hourly@visitor.test', now))).toBe('limited')

    expect(await outcome(consume('192.0.2.60', 'hourly@visitor.test', nextHour))).toBe('ok')

    // Every counter from the previous hour has expired and was swept.
    expect(await countFor(`email:hourly@visitor.test:${hour}`)).toBeNull()
    expect(await countFor(`ip:192.0.2.0:${hour}`)).toBeNull()
    expect(await db.contactRateLimit.count({ where: { expiresAt: { lt: nextHour } } })).toBe(0)
    expect(await countFor(`email:hourly@visitor.test:${hour + 1}`)).toBe(1)
  })

  it('rolls back the IP and email counters when the daily budget rejects', async () => {
    const now = new Date('2026-12-17T10:15:00Z')
    const hour = Math.floor(now.getTime() / HOUR_MS)
    const day = Math.floor(now.getTime() / 86_400_000)

    for (let i = 0; i < 100; i++) {
      expect(await outcome(consume(`10.0.${Math.floor(i / 5)}.${i}`, `daily${i}@visitor.test`, now))).toBe('ok')
    }

    expect(await outcome(consume('10.9.9.9', 'over-budget@visitor.test', now))).toBe('limited')

    expect(await countFor(`total:${day}`)).toBe(100)
    expect(await countFor(`ip:10.9.9.9:${hour}`)).toBeNull()
    expect(await countFor(`email:over-budget@visitor.test:${hour}`)).toBeNull()
  })

  it('stores only keyed hashes, never a plain IP or email', async () => {
    const now = new Date('2026-12-17T10:15:00Z')
    const ip = '198.51.100.77'
    const email = 'private.person@visitor.test'
    await consume(ip, email, now)

    const rows = await db.contactRateLimit.findMany()
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row.key).toMatch(/^[0-9a-f]{64}$/)
      expect(row.key).not.toContain(ip)
      expect(row.key).not.toContain(email)
    }

    const dump = JSON.stringify(await db.$queryRawUnsafe('SELECT * FROM "ContactRateLimit"'))
    expect(dump).not.toContain(ip)
    expect(dump).not.toContain('private.person')
  })
})
