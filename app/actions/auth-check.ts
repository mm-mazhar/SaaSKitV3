// app/actions/auth-check.ts

'use server'

import prisma from '@/app/lib/db'
import { isDisposableEmail } from '@/lib/email-validator'
import { CHECK_DISPOSABLE_EMAILS } from '@/lib/constants'
import { consumeRateLimit, getRateLimitSecret } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/request-ip'
import { headers } from 'next/headers'

const SIGN_IN_WINDOW_MS = 15 * 60 * 1000
// The IP cap is roomy because offices and mobile carriers put many people
// behind one address; the per-email cap is what stops hammering one inbox.
const SIGN_IN_MAX_PER_EMAIL = 5
const SIGN_IN_MAX_PER_IP = 30

/**
 * Pre-flight check the email sign-in form runs before it asks Supabase for a
 * magic link: rejects disposable addresses, then applies sign-in rate limits.
 *
 * This runs before the browser calls Supabase, so someone calling Supabase
 * directly skips it. CAPTCHA (Turnstile) and Supabase's own auth rate limits
 * cover that path; this limit only stops abuse through our own form.
 */
export async function validateEmail(email: string) {
  if (CHECK_DISPOSABLE_EMAILS && isDisposableEmail(email)) {
    return {
      valid: false,
      message: 'Please use a permanent email address (e.g., Gmail, Outlook, or work email).',
    }
  }

  const retryAfterSeconds = await checkSignInRateLimit(email)
  if (retryAfterSeconds !== null) {
    const minutes = Math.ceil(retryAfterSeconds / 60)
    return {
      valid: false,
      message: `Too many sign-in attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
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
    const ip = getClientIp(await headers())
    const rules = [
      { key: `signin-ip:${ip}`, max: SIGN_IN_MAX_PER_IP, windowMs: SIGN_IN_WINDOW_MS },
      { key: `signin-email:${email.trim().toLowerCase()}`, max: SIGN_IN_MAX_PER_EMAIL, windowMs: SIGN_IN_WINDOW_MS },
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
