// tests/email-screening/screening.db.test.ts
// The verdict cache and the sign-up cap against a throwaway Postgres
// database. Skipped unless CONTACT_TEST_DATABASE_URL is set; see
// docs/email-screening.md.

import { randomBytes } from 'node:crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { Webhook } from 'standardwebhooks'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const DATABASE_URL = process.env.CONTACT_TEST_DATABASE_URL

// Tests TRUNCATE tables, so refuse anything but the scratch database.
function assertScratchDatabase(url: string) {
  const { hostname, port, pathname } = new URL(url)
  if (hostname !== '127.0.0.1' || port !== '55439' || pathname !== '/retention_test') {
    throw new Error(`CONTACT_TEST_DATABASE_URL must point at 127.0.0.1:55439/retention_test, got ${hostname}:${port}${pathname}`)
  }
}

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('@/app/lib/db', () => ({
  get default() {
    return holder.db
  },
}))

const thirdParty = vi.hoisted(() => ({ lookupDisposableDomain: vi.fn(), isThirdPartyCheckEnabled: vi.fn(() => true) }))
vi.mock('@/lib/email-third-party', () => thirdParty)

const mx = vi.hoisted(() => ({ hasMailServers: vi.fn(async () => 'yes'), isMailServerCheckEnabled: vi.fn(() => true) }))
vi.mock('@/lib/email-mx', () => mx)

const HOOK_SECRET = randomBytes(32).toString('base64')

function signedSignUp(email: string, ip: string) {
  const raw = JSON.stringify({ metadata: { ip_address: ip }, user: { email } })
  const id = `msg_${randomBytes(6).toString('hex')}`
  const now = new Date()
  return new Request('https://app.test/api/auth/hooks/before-user-created', {
    method: 'POST',
    headers: {
      'webhook-id': id,
      'webhook-timestamp': String(Math.floor(now.getTime() / 1000)),
      'webhook-signature': new Webhook(HOOK_SECRET).sign(id, now, raw),
    },
    body: raw,
  })
}

describe.skipIf(!DATABASE_URL)('email screening (Postgres)', () => {
  let pool: Pool
  let db: PrismaClient

  beforeAll(() => {
    assertScratchDatabase(DATABASE_URL!)
    pool = new Pool({ connectionString: DATABASE_URL, max: 12 })
    db = new PrismaClient({ adapter: new PrismaPg(pool) })
    holder.db = db
  })

  afterAll(async () => {
    await db?.$disconnect()
    await pool?.end()
  })

  beforeEach(async () => {
    vi.clearAllMocks()
    vi.stubEnv('SUPABASE_AUTH_HOOK_SECRET', `v1,whsec_${HOOK_SECRET}`)
    vi.stubEnv('RATE_LIMIT_SECRET', 'signup-cap-test-secret')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    thirdParty.lookupDisposableDomain.mockResolvedValue('ok')
    await db.$executeRawUnsafe('TRUNCATE "EmailDomainVerdict", "RateLimit"')
  })

  describe('verdict cache', () => {
    it('stores a third-party verdict and serves it for 24 hours', async () => {
      const { screenEmail } = await import('@/lib/email-screening')
      const now = new Date('2027-01-04T12:00:00Z')
      thirdParty.lookupDisposableDomain.mockResolvedValue('disposable')

      await expect(screenEmail('ada@burner.example', db, { now })).resolves.toEqual({ ok: false, reason: 'disposable' })
      const row = await db.emailDomainVerdict.findUnique({ where: { domain: 'burner.example' } })
      expect(row).toEqual({ domain: 'burner.example', disposable: true, expiresAt: new Date('2027-01-05T12:00:00Z') })

      thirdParty.lookupDisposableDomain.mockResolvedValue('ok')
      await expect(screenEmail('bob@burner.example', db, { now: new Date('2027-01-05T11:59:59Z') })).resolves.toEqual({
        ok: false,
        reason: 'disposable',
      })
      expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledTimes(1)

      // Expired: asks again, overwrites the row, and clears expired rows.
      await expect(screenEmail('bob@burner.example', db, { now: new Date('2027-01-05T12:00:00Z') })).resolves.toEqual({ ok: true })
      expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledTimes(2)
      expect((await db.emailDomainVerdict.findUnique({ where: { domain: 'burner.example' } }))?.disposable).toBe(false)
    })

    it('stores only the domain, never the address', async () => {
      const { screenEmail } = await import('@/lib/email-screening')
      await screenEmail('ada.lovelace@acme.example', db)
      const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>('SELECT * FROM "EmailDomainVerdict"')
      expect(JSON.stringify(rows)).not.toContain('ada.lovelace')
    })
  })

  describe('sign-up cap', () => {
    it('allows exactly 10 of 12 concurrent sign-ups from one network', async () => {
      const { POST } = await import('@/app/api/auth/hooks/before-user-created/route')

      const responses = await Promise.all(
        Array.from({ length: 12 }, (_, i) => POST(signedSignUp(`user${i}@acme.example`, '203.0.113.50')))
      )
      const bodies = await Promise.all(responses.map((response) => response.json()))

      expect(responses.every((response) => response.status === 200)).toBe(true)
      expect(bodies.filter((body) => !('error' in body))).toHaveLength(10)
      expect(bodies.filter((body) => body.error?.http_code === 403)).toHaveLength(2)
    })

    it('counts each network separately and treats a /64 as one network', async () => {
      vi.stubEnv('SIGNUP_LIMIT_PER_IP_PER_DAY', '2')
      const { POST } = await import('@/app/api/auth/hooks/before-user-created/route')
      const outcome = async (ip: string) => ('error' in (await (await POST(signedSignUp('ada@acme.example', ip))).json()) ? 'rejected' : 'allowed')

      expect(await outcome('2001:db8:1:2::1')).toBe('allowed')
      expect(await outcome('2001:db8:1:2::ffff')).toBe('allowed')
      expect(await outcome('2001:db8:1:2:abcd::9')).toBe('rejected')
      expect(await outcome('2001:db8:1:3::1')).toBe('allowed')
      expect(await outcome('203.0.113.7')).toBe('allowed')
    })
  })
})
