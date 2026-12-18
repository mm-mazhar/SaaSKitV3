// tests/email-screening/pipeline.test.ts
// screenEmail order and short-circuits. DNS and the third-party lookup are
// mocked; the verdict cache uses an in-memory stand-in for Prisma.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mx = vi.hoisted(() => ({ hasMailServers: vi.fn(), isMailServerCheckEnabled: vi.fn() }))
vi.mock('@/lib/email-mx', () => mx)

const thirdParty = vi.hoisted(() => ({ lookupDisposableDomain: vi.fn(), isThirdPartyCheckEnabled: vi.fn() }))
vi.mock('@/lib/email-third-party', () => thirdParty)

const { screenEmail, TRUSTED_EMAIL_PROVIDERS } = await import('@/lib/email-screening')

const NOW = new Date('2027-01-04T12:00:00Z')
const DAY = 86_400_000

function fakeDb() {
  const verdicts = new Map<string, { domain: string; disposable: boolean; expiresAt: Date }>()
  return {
    verdicts,
    user: { findUnique: vi.fn(async (): Promise<{ id: string } | null> => null) },
    emailDomainVerdict: {
      findUnique: vi.fn(async ({ where }: { where: { domain: string } }) => verdicts.get(where.domain) ?? null),
      deleteMany: vi.fn(async () => ({ count: 0 })),
      upsert: vi.fn(async ({ create }: { create: { domain: string; disposable: boolean; expiresAt: Date } }) => {
        verdicts.set(create.domain, create)
        return create
      }),
    },
  }
}
type FakeDb = ReturnType<typeof fakeDb>
let db: FakeDb

const screen = (email: string, options: { checkKnownUser?: boolean } = {}) =>
  screenEmail(email, db as unknown as Parameters<typeof screenEmail>[1], { ...options, now: NOW })

beforeEach(() => {
  vi.clearAllMocks()
  db = fakeDb()
  mx.isMailServerCheckEnabled.mockReturnValue(true)
  mx.hasMailServers.mockResolvedValue('yes')
  thirdParty.isThirdPartyCheckEnabled.mockReturnValue(true)
  thirdParty.lookupDisposableDomain.mockResolvedValue('ok')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('screenEmail', () => {
  it.each(['', 'not-an-email', '@example.com', 'ada@', 'ada@localhost'])('rejects %j as invalid', async (email) => {
    await expect(screen(email)).resolves.toEqual({ ok: false, reason: 'invalid' })
    expect(mx.hasMailServers).not.toHaveBeenCalled()
  })

  it.each([...TRUSTED_EMAIL_PROVIDERS])('allows %s with no lookups at all', async (domain) => {
    await expect(screen(`Ada@${domain.toUpperCase()}`)).resolves.toEqual({ ok: true })
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expect(mx.hasMailServers).not.toHaveBeenCalled()
    expect(thirdParty.lookupDisposableDomain).not.toHaveBeenCalled()
  })

  it('rejects a listed domain (or subdomain) before any lookup, even for an existing user', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'u1' })
    await expect(screen('ada@inbox.mailinator.com')).resolves.toEqual({ ok: false, reason: 'disposable' })
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expect(mx.hasMailServers).not.toHaveBeenCalled()
    expect(thirdParty.lookupDisposableDomain).not.toHaveBeenCalled()
  })

  it('lets an existing user through without DNS or third-party lookups', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'u1' })
    await expect(screen('  Ada@Acme.example ')).resolves.toEqual({ ok: true })
    expect(db.user.findUnique).toHaveBeenCalledWith({ where: { email: 'ada@acme.example' }, select: { id: true } })
    expect(mx.hasMailServers).not.toHaveBeenCalled()
  })

  it('skips the existing-user lookup when asked (the sign-up hook)', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'u1' })
    mx.hasMailServers.mockResolvedValue('no')
    await expect(screen('ada@acme.example', { checkKnownUser: false })).resolves.toEqual({
      ok: false,
      reason: 'no_mail_servers',
    })
    expect(db.user.findUnique).not.toHaveBeenCalled()
  })

  it('rejects a domain without mail servers before asking the third party', async () => {
    mx.hasMailServers.mockResolvedValue('no')
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: false, reason: 'no_mail_servers' })
    expect(mx.hasMailServers).toHaveBeenCalledWith('acme.example')
    expect(thirdParty.lookupDisposableDomain).not.toHaveBeenCalled()
  })

  it('treats an unknown MX answer as a pass', async () => {
    mx.hasMailServers.mockResolvedValue('unknown')
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: true })
    expect(thirdParty.lookupDisposableDomain).toHaveBeenCalled()
  })

  it('skips DNS when the MX check is switched off', async () => {
    mx.isMailServerCheckEnabled.mockReturnValue(false)
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: true })
    expect(mx.hasMailServers).not.toHaveBeenCalled()
  })

  it('asks the third party only after our list and the MX check', async () => {
    await screen('ada@acme.example')
    expect(mx.hasMailServers.mock.invocationCallOrder[0]).toBeLessThan(
      thirdParty.lookupDisposableDomain.mock.invocationCallOrder[0]
    )
    expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledWith('acme.example')
  })

  it('rejects and caches a third-party disposable verdict for 24 h', async () => {
    thirdParty.lookupDisposableDomain.mockResolvedValue('disposable')
    await expect(screen('ada@burner.example')).resolves.toEqual({ ok: false, reason: 'disposable' })
    expect(db.verdicts.get('burner.example')).toEqual({
      domain: 'burner.example',
      disposable: true,
      expiresAt: new Date(NOW.getTime() + DAY),
    })

    await expect(screen('bob@burner.example')).resolves.toEqual({ ok: false, reason: 'disposable' })
    expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledTimes(1)
  })

  it('caches an ok verdict and uses it next time', async () => {
    await screen('ada@acme.example')
    await screen('bob@acme.example')
    expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledTimes(1)
    expect(db.verdicts.get('acme.example')?.disposable).toBe(false)
  })

  it('ignores an expired cache row', async () => {
    db.verdicts.set('acme.example', { domain: 'acme.example', disposable: true, expiresAt: NOW })
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: true })
    expect(thirdParty.lookupDisposableDomain).toHaveBeenCalledOnce()
  })

  it('does not cache or reject an unknown verdict', async () => {
    thirdParty.lookupDisposableDomain.mockResolvedValue('unknown')
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: true })
    expect(db.emailDomainVerdict.upsert).not.toHaveBeenCalled()
  })

  it('never touches the cache or the third party when the switch is off', async () => {
    thirdParty.isThirdPartyCheckEnabled.mockReturnValue(false)
    await expect(screen('ada@acme.example')).resolves.toEqual({ ok: true })
    expect(db.emailDomainVerdict.findUnique).not.toHaveBeenCalled()
    expect(thirdParty.lookupDisposableDomain).not.toHaveBeenCalled()
  })

  it('swallows cache read and write errors', async () => {
    db.emailDomainVerdict.findUnique.mockRejectedValue(new Error('read failed'))
    db.emailDomainVerdict.upsert.mockRejectedValue(new Error('write failed'))
    thirdParty.lookupDisposableDomain.mockResolvedValue('disposable')
    await expect(screen('ada@burner.example')).resolves.toEqual({ ok: false, reason: 'disposable' })
  })
})
