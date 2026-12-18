// lib/email-third-party.ts

import { envFlag } from '@/lib/rate-limit-config'

export type ThirdPartyVerdict = 'disposable' | 'ok' | 'unknown'

const ENDPOINT = 'https://api.tempmailcheck.com/v1/domain'
const TIMEOUT_MS = 3000
const QUOTA_PAUSE_MS = 5 * 60 * 1000
const AUTH_PAUSE_MS = 60 * 60 * 1000

let pausedUntil = 0

/** Off unless explicitly switched on and a key is configured. */
export function isThirdPartyCheckEnabled(): boolean {
  return envFlag('EMAIL_THIRD_PARTY_CHECK_ENABLED', false) && Boolean(process.env.TEMPMAILCHECK_API_KEY?.trim())
}

/** Test hook: lift any quota or auth pause. */
export function resetThirdPartyPause(): void {
  pausedUntil = 0
}

/**
 * Asks tempmailcheck.com whether a domain is disposable. Every failure is
 * 'unknown', which callers treat as allowed: an outage or exhausted quota
 * (free plan: 100 a day, 1,000 a month, 1 a second) must not block sign-ups.
 *
 * Never logs the key or the request URL.
 */
export async function lookupDisposableDomain(
  domain: string,
  { fetchImpl = fetch, now = Date.now() }: { fetchImpl?: typeof fetch; now?: number } = {}
): Promise<ThirdPartyVerdict> {
  const apiKey = process.env.TEMPMAILCHECK_API_KEY?.trim()
  if (!apiKey || now < pausedUntil) return 'unknown'

  let response: Response
  try {
    response = await fetchImpl(`${ENDPOINT}?domain=${encodeURIComponent(domain)}`, {
      headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    return 'unknown'
  }

  if (response.status === 402 || response.status === 429) {
    pausedUntil = now + QUOTA_PAUSE_MS
    console.warn(`[email-third-party] tempmailcheck returned ${response.status}; pausing lookups for 5 minutes`)
    return 'unknown'
  }
  if (response.status === 401) {
    pausedUntil = now + AUTH_PAUSE_MS
    console.error('[email-third-party] tempmailcheck rejected TEMPMAILCHECK_API_KEY (401); pausing lookups for 1 hour')
    return 'unknown'
  }
  if (!response.ok) return 'unknown'

  try {
    return parseVerdict(await response.json())
  } catch {
    return 'unknown'
  }
}

/**
 * Response shape per https://tempmailcheck.com/docs: `disposable` (boolean)
 * and `verdict` (legit | risky | disposable | undeliverable | invalid). Only a
 * disposable answer rejects; undeliverable domains are the MX check's job.
 */
function parseVerdict(body: unknown): ThirdPartyVerdict {
  if (typeof body !== 'object' || body === null) return 'unknown'
  const { disposable, verdict } = body as { disposable?: unknown; verdict?: unknown }
  if (disposable === true || verdict === 'disposable') return 'disposable'
  if (disposable === false) return 'ok'
  return 'unknown'
}
