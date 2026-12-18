// lib/turnstile.ts

import { isIP } from 'node:net'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

// Codes that mean our own setup or Cloudflare is broken, not the visitor.
const CONFIG_ERROR_CODES = new Set(['invalid-input-secret', 'missing-input-secret', 'internal-error'])

export type TurnstileVerdict = 'passed' | 'failed' | 'unavailable'

/**
 * The contact form's bot check is on only when BOTH keys are set. A secret
 * without a site key would reject every visitor, because the form could never
 * render a widget to get a token.
 *
 * These are the contact form's own widget keys. Sign-in uses a separate widget
 * whose secret lives only in Supabase.
 */
export function isContactCaptchaEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY?.trim() && process.env.TURNSTILE_CONTACT_SECRET_KEY?.trim()
  )
}

/**
 * Checks a Turnstile token with Cloudflare's siteverify API.
 *
 * - 'passed': Cloudflare accepted the token.
 * - 'failed': the token is invalid, expired, or already used.
 * - 'unavailable': Cloudflare couldn't be reached or our secret is wrong.
 *   Callers decide what to do; the contact form lets the message through.
 *
 * Never logs the secret or the token.
 */
export async function verifyTurnstileToken(
  token: string,
  secret: string,
  ip: string,
  { fetchImpl = fetch, timeoutMs = 5000 }: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}
): Promise<TurnstileVerdict> {
  const body = new URLSearchParams({ secret, response: token })
  // Skip placeholders such as 'local' and 'unknown' (see getClientIp).
  if (isIP(ip)) body.set('remoteip', ip)

  let result: { success?: boolean; 'error-codes'?: string[] }
  try {
    const response = await fetchImpl(SITEVERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      console.error(`[turnstile] siteverify returned HTTP ${response.status}`)
      return 'unavailable'
    }
    result = await response.json()
  } catch (error) {
    console.error('[turnstile] siteverify request failed:', error instanceof Error ? error.name : 'unknown error')
    return 'unavailable'
  }

  if (result.success === true) return 'passed'

  const codes = result['error-codes'] ?? []
  if (codes.some((code) => CONFIG_ERROR_CODES.has(code))) {
    console.error(`[turnstile] siteverify rejected our configuration: ${codes.join(', ')}`)
    return 'unavailable'
  }
  return 'failed'
}
