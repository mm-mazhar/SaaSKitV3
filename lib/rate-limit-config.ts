// lib/rate-limit-config.ts

/**
 * Rate-limit numbers, overridable per deployment through server-only env vars.
 * Read on every check, so tests can stub them; a deployment picks up a change
 * after a redeploy (or a dev-server restart locally).
 *
 * Supabase Auth's own limits (Dashboard -> Authentication -> Rate Limits) are
 * separate and are not configured here.
 */

/** Positive integer from env, or the default when unset or invalid. */
function envInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim()
  if (!raw) return fallback
  const value = Number(raw)
  if (Number.isInteger(value) && value > 0) return value
  console.error(`[rate-limit] ${name}="${raw}" is not a positive integer; using ${fallback}`)
  return fallback
}

/** Contact form: clock-hour and UTC-day windows (lib/contact/rate-limit.ts). */
export function getContactLimits() {
  return {
    perIpPerHour: envInt('CONTACT_LIMIT_PER_IP_PER_HOUR', 5),
    perEmailPerHour: envInt('CONTACT_LIMIT_PER_EMAIL_PER_HOUR', 3),
    totalPerDay: envInt('CONTACT_LIMIT_TOTAL_PER_DAY', 100),
  }
}

/** Member invites, per inviter per organization. */
export function getInviteLimits() {
  return {
    max: envInt('INVITE_LIMIT_MAX', 1),
    windowMs: envInt('INVITE_LIMIT_WINDOW_SECONDS', 60) * 1000,
  }
}

/** Email sign-in (magic link) pre-flight in app/actions/auth-check.ts. */
export function getSignInLimits() {
  return {
    perEmail: envInt('SIGNIN_LIMIT_PER_EMAIL', 5),
    perIp: envInt('SIGNIN_LIMIT_PER_IP', 30),
    windowMs: envInt('SIGNIN_LIMIT_WINDOW_MINUTES', 15) * 60 * 1000,
  }
}

/**
 * Boolean switch from env: true/1 or false/0, case-insensitive. Anything else
 * logs an error and uses the fallback, so a typo never silently flips a guard.
 */
export function envFlag(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase()
  if (!raw) return fallback
  if (raw === 'true' || raw === '1') return true
  if (raw === 'false' || raw === '0') return false
  console.error(`[config] ${name}="${raw}" is not true/false/1/0; using ${fallback}`)
  return fallback
}

/** New accounts per network per day, enforced in the Supabase Before User Created hook. */
export function signUpLimit() {
  return {
    enabled: envFlag('SIGNUP_IP_LIMIT_ENABLED', true),
    max: envInt('SIGNUP_LIMIT_PER_IP_PER_DAY', 10),
    windowMs: 24 * 60 * 60 * 1000,
  }
}
