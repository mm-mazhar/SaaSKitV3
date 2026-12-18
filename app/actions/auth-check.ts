// app/actions/auth-check.ts

'use server'

import prisma from '@/app/lib/db'
import { CHECK_DISPOSABLE_EMAILS } from '@/lib/constants'
import { screenEmail } from '@/lib/email-screening'
import { ipBucket } from '@/lib/ip-bucket'
import { consumeRateLimit, getRateLimitSecret } from '@/lib/rate-limit'
import { getSignInLimits } from '@/lib/rate-limit-config'
import { getClientIp } from '@/lib/request-ip'
import { EMAIL_SCREENING_MESSAGES } from '@/lib/signup-messages'
import { headers } from 'next/headers'

/**
 * Pre-flight check the email sign-in form runs before it asks Supabase for a
 * magic link: applies sign-in rate limits, then screens the address.
 *
 * The rate limit runs first so a flood of requests cannot buy unlimited DNS
 * and third-party lookups. This runs before the browser calls Supabase, so
 * someone calling Supabase directly skips it; the Before User Created hook
 * (app/api/auth/hooks/before-user-created) screens new accounts on that path.
 */
export async function validateEmail(email: string) {
  const retryAfterSeconds = await checkSignInRateLimit(email)
  if (retryAfterSeconds !== null) {
    const minutes = Math.ceil(retryAfterSeconds / 60)
    return {
      valid: false,
      message: `Too many sign-in attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    }
  }

  if (CHECK_DISPOSABLE_EMAILS) {
    try {
      const screening = await screenEmail(email, prisma)
      if (!screening.ok) return { valid: false, message: EMAIL_SCREENING_MESSAGES[screening.reason] }
    } catch (error) {
      // Fail open: the hook screens again when the account is created.
      console.error('[auth-check] Email screening failed; allowing the attempt:', error)
    }
  }

  return { valid: true }
}

/**
 * Returns seconds until the caller may retry, or null when the attempt is
 * allowed. Fails open: a missing secret or a limiter error must never lock
 * users out of signing in.
 */
async function checkSignInRateLimit(email: string): Promise<number | null> {
  const secret = getRateLimitSecret()
  if (!secret) {
    console.error('[auth-check] RATE_LIMIT_SECRET (or CONTACT_RATE_LIMIT_SECRET / CRON_SECRET) is not set; sign-in is not rate limited')
    return null
  }

  try {
    const ip = ipBucket(getClientIp(await headers()))
    // The IP cap is roomy because offices and mobile carriers put many people
    // behind one address; the per-email cap is what stops hammering one inbox.
    const { perEmail, perIp, windowMs } = getSignInLimits()
    const rules = [
      { key: `signin-ip:${ip}`, max: perIp, windowMs },
      { key: `signin-email:${email.trim().toLowerCase()}`, max: perEmail, windowMs },
    ]
    let retryAfterSeconds: number | null = null
    for (const rule of rules) {
      const result = await consumeRateLimit(prisma, rule, secret)
      if (!result.allowed) {
        retryAfterSeconds = Math.max(retryAfterSeconds ?? 0, result.retryAfterSeconds)
      }
    }
    return retryAfterSeconds
  } catch (error) {
    console.error('[auth-check] Sign-in rate limit check failed; allowing the attempt:', error)
    return null
  }
}
