// lib/email-validator.ts

import { domainToASCII } from 'node:url'
import disposableDomains from '@/lib/data/disposable-domains.json'

const disposableDomainSet = new Set(disposableDomains as string[])

/**
 * Normalised domain of an address: trimmed, lowercased, the part after the
 * last "@", trailing dots removed and IDNs converted to punycode. Null when
 * there is no local part or no domain.
 */
export function getEmailDomain(email: string): string | null {
  const normalized = email.trim().toLowerCase()
  const atIndex = normalized.lastIndexOf('@')
  if (atIndex <= 0 || atIndex === normalized.length - 1) return null

  const domain = domainToASCII(normalized.slice(atIndex + 1).replace(/\.+$/, ''))
  return domain || null
}

/**
 * True when the domain or any parent of it is on the disposable list, so
 * `x.y.mailinator.com` matches `mailinator.com`. The bare TLD is never tested:
 * one stray TLD in the upstream list must not block a whole country.
 */
export function isDisposableDomain(domain: string): boolean {
  const labels = domain.split('.')
  for (let i = 0; i < labels.length - 1; i++) {
    if (disposableDomainSet.has(labels.slice(i).join('.'))) return true
  }
  return false
}

export function isDisposableEmail(email: string): boolean {
  if (!email) return false
  const domain = getEmailDomain(email)
  return domain !== null && isDisposableDomain(domain)
}
