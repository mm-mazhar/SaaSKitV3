// app/api/cron/refresh-disposable-domains/route.ts
//
// Weekly Vercel cron. The disposable-domain list is refreshed at build time
// (scripts/update-domains.mjs), and builds only happen when code changes, so
// this triggers a redeploy through a Vercel Deploy Hook to keep the list fresh.

import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TIMEOUT_MS = 15_000

export async function GET(request: Request) {
  // Fails closed: without CRON_SECRET anyone could trigger deploys.
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[refresh-disposable-domains] CRON_SECRET is not set; refusing to run')
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!matches(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // The hook URL is itself a credential: it is never logged or returned.
  const hookUrl = process.env.VERCEL_DEPLOY_HOOK_URL?.trim()
  if (!hookUrl) return Response.json({ status: 'skipped', reason: 'VERCEL_DEPLOY_HOOK_URL is not set' })

  try {
    const response = await fetch(hookUrl, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' })
    if (!response.ok) {
      console.error(`[refresh-disposable-domains] Deploy hook returned ${response.status}`)
      return Response.json({ error: 'Deploy hook failed' }, { status: 502 })
    }
    return Response.json({ status: 'triggered' })
  } catch (error) {
    const reason = error instanceof Error ? error.name : 'unknown error'
    console.error(`[refresh-disposable-domains] Deploy hook request failed (${reason})`)
    return Response.json({ error: 'Deploy hook failed' }, { status: 502 })
  }
}

function matches(received: string, expected: string): boolean {
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
