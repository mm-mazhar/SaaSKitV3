// lib/rate-limit.ts

import { createHmac } from 'node:crypto'
import { Prisma, type PrismaClient } from '@prisma/client'

export interface RateLimitRule {
  /** Logical bucket, e.g. `invite:<orgId>:<userId>`. Hashed before storage. */
  key: string
  /** Attempts allowed per window. */
  max: number
  windowMs: number
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number }

/** HMAC key for rate-limit buckets. Server-only; never expose it with a NEXT_PUBLIC_ prefix. */
export function getRateLimitSecret(): string | undefined {
  return process.env.RATE_LIMIT_SECRET || process.env.CONTACT_RATE_LIMIT_SECRET || process.env.CRON_SECRET
}

const hashKey = (secret: string, key: string) => createHmac('sha256', secret).update(key).digest('hex')

/**
 * Fixed-window counter shared across serverless instances. The window starts at
 * the first attempt and the whole check is one atomic upsert, so concurrent
 * requests cannot slip past the limit.
 *
 * Every call counts as an attempt, including rejected ones; a rejection never
 * extends the window. Keys are HMAC-SHA256 hashes, so the RateLimit table
 * never holds a raw IP, email, or id.
 */
export async function consumeRateLimit(
  db: Pick<PrismaClient, '$queryRaw' | 'rateLimit'>,
  rule: RateLimitRule,
  secret: string,
  now = new Date()
): Promise<RateLimitResult> {
  const key = hashKey(secret, rule.key)
  const expiry = new Date(now.getTime() + rule.windowMs)
  // Lazy cleanup: expired windows are never read again.
  await db.rateLimit.deleteMany({ where: { expiresAt: { lte: now } } })
  const [row] = await db.$queryRaw<{ count: number; expiresAt: Date }[]>(Prisma.sql`
    INSERT INTO "RateLimit" (key, count, "expiresAt")
    VALUES (${key}, 1, ${expiry})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE "RateLimit".count + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expiry} ELSE "RateLimit"."expiresAt" END
    RETURNING count, "expiresAt"
  `)
  if (row && row.count <= rule.max) return { allowed: true }
  const retryMs = row ? row.expiresAt.getTime() - now.getTime() : rule.windowMs
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)) }
}

/** Gives an attempt back, e.g. when the guarded action failed before doing anything. */
export async function refundRateLimit(
  db: Pick<PrismaClient, 'rateLimit'>,
  rule: RateLimitRule,
  secret: string
): Promise<void> {
  await db.rateLimit.deleteMany({ where: { key: hashKey(secret, rule.key) } })
}
