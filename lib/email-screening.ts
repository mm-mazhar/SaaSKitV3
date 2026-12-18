// lib/email-screening.ts

import type { PrismaClient } from '@prisma/client'
import { hasMailServers, isMailServerCheckEnabled } from '@/lib/email-mx'
import { isThirdPartyCheckEnabled, lookupDisposableDomain } from '@/lib/email-third-party'
import { getEmailDomain, isDisposableDomain } from '@/lib/email-validator'
import type { EmailScreeningReason } from '@/lib/signup-messages'

export type EmailScreeningResult = { ok: true } | { ok: false; reason: EmailScreeningReason }

type ScreeningDb = Pick<PrismaClient, 'user' | 'emailDomainVerdict'>

/**
 * Large consumer providers: never disposable and always accept mail, so they
 * skip every lookup. Exact match only; subdomains get the normal checks.
 */
export const TRUSTED_EMAIL_PROVIDERS: ReadonlySet<string> = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'aol.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'fastmail.com',
  'hey.com',
  'zoho.com',
  'gmx.com',
])

const VERDICT_TTL_MS = 24 * 60 * 60 * 1000

/**
 * Decides whether an address may sign up or be invited. Checks run cheapest
 * first and stop at the first rejection:
 *
 *   1. syntax             -> invalid
 *   2. trusted provider   -> allowed
 *   3. our disposable list (parent-domain match) -> disposable
 *   4. existing user      -> allowed (when checkKnownUser)
 *   5. MX lookup          -> no_mail_servers on a definite "no"
 *   6. cached third-party verdict, then
 *   7. third-party lookup -> disposable
 *
 * Lookup failures always allow: a DNS or provider outage must not stop
 * real people signing up.
 */
export async function screenEmail(
  email: string,
  db: ScreeningDb,
  { checkKnownUser = true, now = new Date() }: { checkKnownUser?: boolean; now?: Date } = {}
): Promise<EmailScreeningResult> {
  const domain = getEmailDomain(email)
  if (!domain || !domain.includes('.')) return { ok: false, reason: 'invalid' }

  if (TRUSTED_EMAIL_PROVIDERS.has(domain)) return { ok: true }
  if (isDisposableDomain(domain)) return { ok: false, reason: 'disposable' }

  if (checkKnownUser) {
    const existing = await db.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true } })
    if (existing) return { ok: true }
  }

  if (isMailServerCheckEnabled() && (await hasMailServers(domain)) === 'no') {
    return { ok: false, reason: 'no_mail_servers' }
  }

  if (!isThirdPartyCheckEnabled()) return { ok: true }

  const cached = await readVerdict(db, domain, now)
  if (cached !== null) return cached ? { ok: false, reason: 'disposable' } : { ok: true }

  const verdict = await lookupDisposableDomain(domain)
  if (verdict === 'unknown') return { ok: true }
  await writeVerdict(db, domain, verdict === 'disposable', now)
  return verdict === 'disposable' ? { ok: false, reason: 'disposable' } : { ok: true }
}

/** Cached disposable flag, or null when absent, expired or unreadable. */
async function readVerdict(db: ScreeningDb, domain: string, now: Date): Promise<boolean | null> {
  try {
    const row = await db.emailDomainVerdict.findUnique({ where: { domain } })
    return row && row.expiresAt > now ? row.disposable : null
  } catch (error) {
    console.error('[email-screening] Could not read the domain verdict cache:', error)
    return null
  }
}

async function writeVerdict(db: ScreeningDb, domain: string, disposable: boolean, now: Date) {
  const expiresAt = new Date(now.getTime() + VERDICT_TTL_MS)
  try {
    // Lazy cleanup, as in lib/rate-limit.ts: expired rows are never read again.
    await db.emailDomainVerdict.deleteMany({ where: { expiresAt: { lte: now } } })
    await db.emailDomainVerdict.upsert({
      where: { domain },
      create: { domain, disposable, expiresAt },
      update: { disposable, expiresAt },
    })
  } catch (error) {
    console.error('[email-screening] Could not write the domain verdict cache:', error)
  }
}
