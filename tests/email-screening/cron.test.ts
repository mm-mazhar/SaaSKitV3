// tests/email-screening/cron.test.ts
// Weekly cron that redeploys to refresh the disposable-domain list.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/cron/refresh-disposable-domains/route'

const CRON_SECRET = 'cron-secret-for-tests'
const HOOK_URL = 'https://api.vercel.com/v1/integrations/deploy/prj_test/hook-token-abc'

const fetchMock = vi.fn<typeof fetch>()
const request = (authorization?: string) =>
  new Request('https://app.test/api/cron/refresh-disposable-domains', {
    headers: authorization ? { authorization } : {},
  })

function logged() {
  return [...vi.mocked(console.error).mock.calls, ...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.log).mock.calls]
    .flat()
    .map((value) => (value instanceof Error ? `${value.message} ${String(value.cause)}` : String(value)))
    .join(' ')
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('CRON_SECRET', CRON_SECRET)
  vi.stubEnv('VERCEL_DEPLOY_HOOK_URL', HOOK_URL)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('refresh-disposable-domains cron', () => {
  it('fails closed when CRON_SECRET is unset, even with no header', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await GET(request())).status).toBe(401)
    expect((await GET(request('Bearer '))).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([undefined, 'Bearer wrong', `Bearer ${CRON_SECRET}x`, CRON_SECRET])('rejects authorization %j', async (auth) => {
    expect((await GET(request(auth))).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('POSTs to the deploy hook with a timeout', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 201 }))

    const response = await GET(request(`Bearer ${CRON_SECRET}`))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'triggered' })
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(HOOK_URL)
    expect(init?.method).toBe('POST')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('skips with 200 when no deploy hook is configured', async () => {
    vi.stubEnv('VERCEL_DEPLOY_HOOK_URL', '')
    const response = await GET(request(`Bearer ${CRON_SECRET}`))
    expect(response.status).toBe(200)
    expect((await response.json()).status).toBe('skipped')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['an error status', () => Promise.resolve(new Response('nope', { status: 500 }))],
    ['a network error', () => Promise.reject(new TypeError(`fetch failed for ${HOOK_URL}`))],
    ['a timeout', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
  ])('returns 502 on %s without logging or returning the URL', async (_label, respond) => {
    fetchMock.mockImplementation(respond)

    const response = await GET(request(`Bearer ${CRON_SECRET}`))

    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('hook-token-abc')
    expect(logged()).not.toContain('hook-token-abc')
  })
})
