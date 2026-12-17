// lib/request-ip.ts

/**
 * Client IP for rate limiting.
 *
 * On Vercel the platform overwrites x-forwarded-for, so its first entry is the
 * real client IP. Anywhere else the header is client-controlled, so every
 * request shares one 'local' bucket instead of trusting it.
 */
export function getClientIp(headers: Pick<Headers, 'get'>): string {
  if (process.env.VERCEL !== '1') return 'local'
  return headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
}
