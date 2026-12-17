// lib/contact/rate-limit.ts

import { createHmac } from 'node:crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import { ORPCError } from '@orpc/server'
import { getContactLimits } from '@/lib/rate-limit-config'

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

/**
 * Counts one contact-form submission against three fixed-window limits:
 * per IP per clock hour, per email per clock hour, and in total per UTC day.
 * Defaults are 5, 3 and 100; see getContactLimits for the env overrides.
 *
 * Counters live in Postgres so the limit holds across serverless instances.
 * Keys are HMAC-SHA256 hashes of the IP or email plus the window, so the
 * table never stores a plain IP or email address. Each counter is bumped
 * with an atomic upsert inside one transaction: if any limit rejects, the
 * whole transaction rolls back and the other counters are not charged.
 *
 * @throws ORPCError TOO_MANY_REQUESTS when any limit is exceeded
 */
export async function consumeContactRateLimit(
  db: PrismaClient,
  ip: string,
  email: string,
  secret: string,
  now = new Date()
): Promise<void> {
  const hour = Math.floor(now.getTime() / HOUR_MS)
  const day = Math.floor(now.getTime() / DAY_MS)
  const config = getContactLimits()
  const limits = [
    { key: `ip:${ip}:${hour}`, max: config.perIpPerHour, end: (hour + 1) * HOUR_MS },
    { key: `email:${email.toLowerCase()}:${hour}`, max: config.perEmailPerHour, end: (hour + 1) * HOUR_MS },
    { key: `total:${day}`, max: config.totalPerDay, end: (day + 1) * DAY_MS },
  ]

  await db.$transaction(async (tx) => {
    // Lazy cleanup: expired windows are never read again, so drop them here
    // rather than running a separate cron.
    await tx.contactRateLimit.deleteMany({ where: { expiresAt: { lt: now } } })

    for (const limit of limits) {
      const key = createHmac('sha256', secret).update(limit.key).digest('hex')
      const [counter] = await tx.$queryRaw<{ count: number }[]>(Prisma.sql`
        INSERT INTO "ContactRateLimit" (key, count, "expiresAt")
        VALUES (${key}, 1, ${new Date(limit.end)})
        ON CONFLICT (key) DO UPDATE SET count = "ContactRateLimit".count + 1
        RETURNING count
      `)
      if (!counter || counter.count > limit.max) {
        throw new ORPCError('TOO_MANY_REQUESTS', {
          message: 'Too many messages. Please try again later or email us directly.',
        })
      }
    }
  })
}
