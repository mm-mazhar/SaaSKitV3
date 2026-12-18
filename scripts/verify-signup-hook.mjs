// scripts/verify-signup-hook.mjs
//
// Checks the Supabase "Before User Created" hook against a live deployment.
// See docs/email-screening.md ("Checking the live hook").
//
//   node scripts/verify-signup-hook.mjs \
//     --app-url https://example.com --supabase-url https://xyz.supabase.co
//
// The anon key is read from SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY /
// NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Keys are never printed.
//
// Checks:
//   1. An unsigned POST to the hook endpoint is refused with 401.
//   2. A Supabase sign-up with a disposable address is refused with our message.
//   3. Only with --create-real-user: a sign-up at a trusted domain succeeds.
//      This CREATES A REAL USER and sends a confirmation email.

import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

/** Must match EMAIL_SCREENING_MESSAGES.disposable in lib/signup-messages.ts (a test enforces it). */
export const DISPOSABLE_MESSAGE = 'Please use a permanent email address (e.g., Gmail, Outlook, or work email).'

const HOOK_PATH = '/api/auth/hooks/before-user-created'
const TIMEOUT_MS = 15_000

/**
 * @typedef {{ name: string, status: 'PASS' | 'FAIL' | 'SKIP', detail: string, next?: string }} CheckResult
 * @typedef {{
 *   appUrl: string,
 *   supabaseUrl: string,
 *   anonKey: string,
 *   createRealUser?: boolean,
 *   realUserEmail?: string,
 *   captchaToken?: string,
 *   fetchImpl?: typeof fetch,
 * }} CheckOptions
 */

/**
 * Runs every check and returns one result each. Never throws for a network
 * failure: that is reported as a FAIL with a hint.
 *
 * @param {CheckOptions} options
 * @returns {Promise<CheckResult[]>}
 */
export async function runChecks(options) {
  return [
    await checkUnsignedRequest(options),
    await checkDisposableSignUp(options),
    options.createRealUser
      ? await checkRealSignUp(options)
      : { name: 'Trusted-domain sign-up', status: 'SKIP', detail: 'Pass --create-real-user to run it (creates a real user).' },
  ]
}

/** @param {CheckOptions} options @returns {Promise<CheckResult>} */
async function checkUnsignedRequest({ appUrl, fetchImpl = fetch }) {
  const name = 'Hook endpoint refuses unsigned requests'
  let response
  try {
    response = await fetchImpl(new URL(HOOK_PATH, appUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: { email: 'probe@example.com' } }),
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    return fail(name, `request failed (${describe(error)})`, 'Check --app-url and that the deployment is up.')
  }

  if (response.status === 401) return { name, status: 'PASS', detail: '401 as expected' }
  if (response.status === 500) {
    return fail(name, 'got 500', 'SUPABASE_AUTH_HOOK_SECRET is probably not set on this deployment. Set it in Vercel and redeploy.')
  }
  if (response.status === 404) {
    return fail(name, 'got 404', 'The deployment at --app-url does not have the hook route yet. Deploy main first.')
  }
  if (response.status >= 300 && response.status < 400) {
    return fail(name, `got a ${response.status} redirect`, 'Something (proxy.ts, a redirect rule, or the wrong host) is redirecting the hook path. Supabase does not follow redirects.')
  }
  return fail(name, `got ${response.status}`, 'Expected 401 for a request with no signature. Check the route in app/api/auth/hooks/before-user-created.')
}

/** @param {CheckOptions} options @returns {Promise<CheckResult>} */
async function checkDisposableSignUp(options) {
  const name = 'Supabase refuses a disposable address with our message'
  const email = `hook-check-${randomBytes(6).toString('hex')}@mailinator.com`
  const result = await signUp(options, email)
  if ('error' in result) return fail(name, result.error, 'Check --supabase-url and the anon key.')

  const { status, text } = result
  if (status >= 200 && status < 300) {
    return fail(
      name,
      `sign-up was accepted (${status}); a user may now exist for ${email}`,
      'The hook is not enabled, or not screening. Enable it under Authentication > Auth Hooks, and delete that user in Supabase.'
    )
  }
  if (text.includes(DISPOSABLE_MESSAGE)) return { name, status: 'PASS', detail: `refused (${status}) with our message` }
  if (/captcha/i.test(text)) {
    return fail(
      name,
      `refused by CAPTCHA before the hook ran (${status})`,
      'Supabase CAPTCHA protection is on. Pass a fresh Turnstile token with --captcha-token, or test from the sign-up form instead.'
    )
  }
  if (/hook/i.test(text)) {
    return fail(
      name,
      `refused with a generic hook error (${status}): ${excerpt(text)}`,
      'Supabase could not use the hook response. Check that the secret in Vercel matches the one in Supabase and look at the Vercel function logs.'
    )
  }
  return fail(name, `refused (${status}) without our message: ${excerpt(text)}`, 'See the Supabase Auth logs for the reason.')
}

/** @param {CheckOptions} options @returns {Promise<CheckResult>} */
async function checkRealSignUp(options) {
  const name = 'Supabase accepts a trusted-domain address'
  const email = options.realUserEmail || `hook-check-${randomBytes(8).toString('hex')}@gmail.com`
  const result = await signUp(options, email)
  if ('error' in result) return fail(name, result.error, 'Check --supabase-url and the anon key.')

  const { status, text } = result
  if (status >= 200 && status < 300) {
    return {
      name,
      status: 'PASS',
      detail: `accepted (${status}) for ${email}`,
      next: 'Delete this test user in Supabase (Authentication > Users).',
    }
  }
  if (text.includes('Too many accounts have been created from your network today')) {
    return fail(name, 'refused by the per-network cap', 'Wait a day, raise SIGNUP_LIMIT_PER_IP_PER_DAY, or set SIGNUP_IP_LIMIT_ENABLED=false.')
  }
  return fail(name, `refused (${status}): ${excerpt(text)}`, 'See the Supabase Auth logs and the Vercel function logs.')
}

/**
 * @param {CheckOptions} options
 * @param {string} email
 * @returns {Promise<{ status: number, text: string } | { error: string }>}
 */
async function signUp({ supabaseUrl, anonKey, captchaToken, fetchImpl = fetch }, email) {
  /** @type {Record<string, unknown>} */
  const body = { email, password: `Hc-${randomBytes(18).toString('base64url')}` }
  if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken }
  try {
    const response = await fetchImpl(new URL('/auth/v1/signup', supabaseUrl), {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return { status: response.status, text: await response.text() }
  } catch (error) {
    return { error: `request failed (${describe(error)})` }
  }
}

/** @param {string} name @param {string} detail @param {string} next @returns {CheckResult} */
function fail(name, detail, next) {
  return { name, status: 'FAIL', detail, next }
}

/** @param {unknown} error */
function describe(error) {
  return error instanceof Error ? error.name : 'unknown error'
}

/** @param {string} text */
function excerpt(text) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > 200 ? `${flat.slice(0, 200)}…` : flat || '(empty body)'
}

/**
 * @param {string[]} argv
 * @param {Record<string, string | undefined>} env
 * @returns {{ options: CheckOptions } | { error: string }}
 */
export function parseArgs(argv, env) {
  /** @type {Record<string, string>} */
  const values = {}
  let createRealUser = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--create-real-user') {
      createRealUser = true
    } else if (['--app-url', '--supabase-url', '--email', '--captcha-token'].includes(arg)) {
      const value = argv[++i]
      if (!value || value.startsWith('--')) return { error: `${arg} needs a value` }
      values[arg] = value
    } else {
      return { error: `unknown argument ${arg}` }
    }
  }

  const appUrl = values['--app-url'] || env.APP_URL
  const supabaseUrl = values['--supabase-url'] || env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!appUrl) return { error: 'set APP_URL or pass --app-url' }
  if (!supabaseUrl) return { error: 'set SUPABASE_URL or pass --supabase-url' }
  if (!anonKey) return { error: 'set SUPABASE_ANON_KEY (the key is never printed)' }
  for (const [label, url] of [['app URL', appUrl], ['Supabase URL', supabaseUrl]]) {
    if (!isAllowedUrl(url)) return { error: `the ${label} must be an https:// URL (http:// only for localhost)` }
  }
  if (values['--email'] && !createRealUser) return { error: '--email only applies with --create-real-user' }

  return {
    options: {
      appUrl,
      supabaseUrl,
      anonKey,
      createRealUser,
      realUserEmail: values['--email'],
      captchaToken: values['--captcha-token'],
    },
  }
}

/** @param {string} url */
function isAllowedUrl(url) {
  if (!URL.canParse(url)) return false
  const { protocol, hostname } = new URL(url)
  return protocol === 'https:' || (protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname))
}

/**
 * @param {CheckResult[]} results
 * @param {Pick<Console, 'log'>} log
 * @returns {number} Process exit code: 1 if any check failed.
 */
export function report(results, log = console) {
  for (const { name, status, detail, next } of results) {
    log.log(`${status.padEnd(4)}  ${name}: ${detail}`)
    if (next) log.log(`      Next: ${next}`)
  }
  return results.some((result) => result.status === 'FAIL') ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const parsed = parseArgs(process.argv.slice(2), process.env)
  if ('error' in parsed) {
    console.error(`verify-signup-hook: ${parsed.error}`)
    process.exitCode = 2
  } else {
    if (parsed.options.createRealUser) {
      console.log('--create-real-user: this creates a real Supabase user and sends a confirmation email.\n')
    }
    process.exitCode = report(await runChecks(parsed.options))
  }
}
