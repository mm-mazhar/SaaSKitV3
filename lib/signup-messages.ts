// lib/signup-messages.ts
//
// Visitor-facing sign-up rejections. Shared by server code (screening, the
// Supabase hook) and client code (the auth error page), so no server imports.

export type EmailScreeningReason = 'invalid' | 'disposable' | 'no_mail_servers'

export const EMAIL_SCREENING_MESSAGES: Record<EmailScreeningReason, string> = {
  invalid: 'Enter a valid email address.',
  disposable: 'Please use a permanent email address (e.g., Gmail, Outlook, or work email).',
  no_mail_servers: 'That email domain doesn’t appear to receive mail. Please check the address for typos.',
}

export const SIGNUP_CAP_MESSAGE =
  'Too many accounts have been created from your network today. Please try again tomorrow, or contact us if you think this is a mistake.'

const KNOWN_REJECTIONS = new Set<string>([...Object.values(EMAIL_SCREENING_MESSAGES), SIGNUP_CAP_MESSAGE])

/**
 * One of our own sign-up rejection messages, read from the URL hash Supabase
 * redirects to after a hook rejects an OAuth sign-up
 * (`#error=access_denied&error_description=...`, encoded twice). Returns null
 * for anything else: the hash is attacker-controlled, so arbitrary text must
 * never be rendered as if it came from us.
 */
export function knownSignupRejection(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  let description = params.get('error_description')
  // URLSearchParams undoes one layer of encoding; undo up to two more.
  for (let i = 0; description !== null && i < 3; i++) {
    if (KNOWN_REJECTIONS.has(description)) return description
    try {
      const decoded = decodeURIComponent(description.replace(/\+/g, ' '))
      if (decoded === description) break
      description = decoded
    } catch {
      break
    }
  }
  return null
}
