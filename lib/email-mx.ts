// lib/email-mx.ts

import { Resolver } from 'node:dns/promises'
import { envFlag } from '@/lib/rate-limit-config'

export type MailServerVerdict = 'yes' | 'no' | 'unknown'

const YES_TTL_MS = 6 * 60 * 60 * 1000
const NO_TTL_MS = 10 * 60 * 1000
const MAX_CACHED_DOMAINS = 2000

const cache = new Map<string, { verdict: 'yes' | 'no'; expiresAt: number }>()

export function isMailServerCheckEnabled(): boolean {
  return envFlag('EMAIL_MX_CHECK_ENABLED', true)
}

/** Test hook: forget every cached verdict. */
export function clearMailServerCache(): void {
  cache.clear()
}

/**
 * Whether a domain can receive mail. 'no' only for a definite answer: the
 * domain does not exist, publishes a null MX ("."), or has neither MX nor an
 * A/AAAA fallback (RFC 5321 implicit MX). Timeouts and server failures are
 * 'unknown', are not cached, and must never block anyone.
 */
export async function hasMailServers(domain: string, now = Date.now()): Promise<MailServerVerdict> {
  const cached = cache.get(domain)
  if (cached && cached.expiresAt > now) return cached.verdict
  if (cached) cache.delete(domain)

  const verdict = await lookup(domain)
  if (verdict !== 'unknown') remember(domain, verdict, now)
  return verdict
}

async function lookup(domain: string): Promise<MailServerVerdict> {
  const resolver = new Resolver({ timeout: 1500, tries: 1 })
  try {
    const records = await resolver.resolveMx(domain)
    if (records.length === 0) return hasAddress(resolver, domain)
    // RFC 7505 null MX: the domain explicitly accepts no mail.
    if (records.every((record) => record.exchange === '' || record.exchange === '.')) return 'no'
    return 'yes'
  } catch (error) {
    const code = errorCode(error)
    if (code === 'ENOTFOUND') return 'no'
    if (code === 'ENODATA') return hasAddress(resolver, domain)
    return 'unknown'
  }
}

async function hasAddress(resolver: Resolver, domain: string): Promise<MailServerVerdict> {
  let definiteMisses = 0
  for (const resolve of [() => resolver.resolve4(domain), () => resolver.resolve6(domain)]) {
    try {
      if ((await resolve()).length > 0) return 'yes'
      definiteMisses++
    } catch (error) {
      const code = errorCode(error)
      if (code === 'ENODATA' || code === 'ENOTFOUND') definiteMisses++
    }
  }
  return definiteMisses === 2 ? 'no' : 'unknown'
}

function remember(domain: string, verdict: 'yes' | 'no', now: number) {
  if (cache.size >= MAX_CACHED_DOMAINS) {
    // Maps iterate in insertion order, so the first key is the oldest entry.
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(domain, { verdict, expiresAt: now + (verdict === 'yes' ? YES_TTL_MS : NO_TTL_MS) })
}

function errorCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined
}
