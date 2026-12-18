// scripts/lib/validate-domain-list.mjs

/** Minimum size of a plausible upstream list; the generic list is ~75k entries. */
export const MIN_ENTRIES = 50_000

/** A refresh may shrink the list by at most this fraction of the committed copy. */
export const MAX_SHRINK = 0.1

const DOMAIN_PATTERN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/

/**
 * Domains that must never be treated as disposable: the trusted providers in
 * lib/email-screening.ts, plus shared suffixes where one bad entry would block
 * every customer underneath (parent-domain matching makes `co.uk` mean all of
 * .co.uk).
 */
export const PROTECTED_DOMAINS = new Set([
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
  'co.uk',
  'com.au',
  'co.jp',
  'com.br',
  'co.in',
  'eu.org',
  'github.io',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
])

/**
 * Checks a downloaded disposable-domain list before it replaces the committed one.
 *
 * @param {unknown} candidate Parsed JSON from upstream.
 * @param {number} committedCount Entries in the list currently on disk (0 if none).
 * @returns {{ ok: true, domains: string[] } | { ok: false, error: string }}
 */
export function validateDomainList(candidate, committedCount) {
  if (!Array.isArray(candidate)) return { ok: false, error: 'list is not a JSON array' }
  if (candidate.length < MIN_ENTRIES) {
    return { ok: false, error: `list has ${candidate.length} entries; expected at least ${MIN_ENTRIES}` }
  }
  if (committedCount > 0 && candidate.length < committedCount * (1 - MAX_SHRINK)) {
    return {
      ok: false,
      error: `list shrank from ${committedCount} to ${candidate.length} entries (more than ${MAX_SHRINK * 100}%)`,
    }
  }

  for (const entry of candidate) {
    if (typeof entry !== 'string' || !DOMAIN_PATTERN.test(entry)) {
      return { ok: false, error: `invalid entry: ${JSON.stringify(entry).slice(0, 80)}` }
    }
    if (PROTECTED_DOMAINS.has(entry)) return { ok: false, error: `list contains protected domain ${entry}` }
  }
  return { ok: true, domains: candidate }
}
