// app/api/auth/hooks/before-user-created/route.ts
//
// Supabase Auth "Before User Created" hook. Supabase calls this before it
// creates a NEW user (email, magic link or OAuth); existing users signing in
// never reach it. This is the only screening that covers someone calling the
// Supabase API directly or signing up with Google.

import prisma from '@/app/lib/db'
import { CHECK_DISPOSABLE_EMAILS } from '@/lib/constants'
import { screenEmail } from '@/lib/email-screening'
import { ipBucket, isIpAddress } from '@/lib/ip-bucket'
import { consumeRateLimit, getRateLimitSecret } from '@/lib/rate-limit'
import { signUpLimit } from '@/lib/rate-limit-config'
import { EMAIL_SCREENING_MESSAGES, SIGNUP_CAP_MESSAGE } from '@/lib/signup-messages'
import { Webhook } from 'standardwebhooks'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface BeforeUserCreatedPayload {
  metadata?: { ip_address?: unknown }
  user?: { email?: unknown }
}

/**
 * Supabase only surfaces a hook's message from a 200 response carrying
 * `{ error: { http_code, message } }`. Any 4xx/5xx status is replaced with a
 * generic "hook" error (and 429/503 are retried), so rejections are 200s.
 */
const allow = () => Response.json({}, { status: 200 })
const reject = (httpCode: 400 | 403, message: string) =>
  Response.json({ error: { http_code: httpCode, message } }, { status: 200 })

export async function POST(request: Request) {
  const secrets = hookSecrets()
  if (secrets.length === 0) {
    console.error('[before-user-created] SUPABASE_AUTH_HOOK_SECRET is not set')
    return Response.json({ error: 'Hook is not configured' }, { status: 500 })
  }

  const payload = verify(await request.text(), Object.fromEntries(request.headers), secrets)
  if (!payload) return Response.json({ error: 'Invalid signature' }, { status: 401 })

  // The cap runs before screening so a flood of sign-ups from one network
  // cannot buy unlimited DNS and third-party lookups.
  if (await overSignUpCap(payload.metadata?.ip_address)) {
    console.warn('[before-user-created] Sign-up rejected: per-network daily cap reached')
    return reject(403, SIGNUP_CAP_MESSAGE)
  }

  const email = typeof payload.user?.email === 'string' ? payload.user.email.trim() : ''
  // Phone and anonymous sign-ups have no email to screen.
  if (!email || !CHECK_DISPOSABLE_EMAILS) return allow()

  try {
    const screening = await screenEmail(email, prisma, { checkKnownUser: false })
    if (!screening.ok) return reject(400, EMAIL_SCREENING_MESSAGES[screening.reason])
  } catch (error) {
    console.error('[before-user-created] Email screening failed; allowing the sign-up:', error)
  }
  return allow()
}

/**
 * Secrets in Supabase's `v1,whsec_<base64>` form. Several may be joined with
 * "|" so a new secret can be added before the old one is removed.
 */
function hookSecrets(): string[] {
  return (process.env.SUPABASE_AUTH_HOOK_SECRET ?? '')
    .split('|')
    .map((secret) => secret.trim().replace(/^v1,/, ''))
    .filter(Boolean)
}

/** The parsed body when any secret verifies it, otherwise null. */
function verify(body: string, headers: Record<string, string>, secrets: string[]): BeforeUserCreatedPayload | null {
  for (const secret of secrets) {
    try {
      const payload = new Webhook(secret).verify(body, headers)
      return typeof payload === 'object' && payload !== null ? (payload as BeforeUserCreatedPayload) : null
    } catch {
      // Wrong secret, stale timestamp, tampered or non-JSON body: try the next secret.
    }
  }
  return null
}

/** Fails open: disabled, no usable IP, no secret or a limiter error all allow. */
async function overSignUpCap(ip: unknown): Promise<boolean> {
  const { enabled, max, windowMs } = signUpLimit()
  if (!enabled || typeof ip !== 'string' || !isIpAddress(ip.trim())) return false

  const secret = getRateLimitSecret()
  if (!secret) {
    console.error('[before-user-created] RATE_LIMIT_SECRET (or CONTACT_RATE_LIMIT_SECRET / CRON_SECRET) is not set; sign-ups are not capped')
    return false
  }

  try {
    const result = await consumeRateLimit(prisma, { key: `signup-ip:${ipBucket(ip)}`, max, windowMs }, secret)
    return !result.allowed
  } catch (error) {
    console.error('[before-user-created] Sign-up cap check failed; allowing the sign-up:', error)
    return false
  }
}
