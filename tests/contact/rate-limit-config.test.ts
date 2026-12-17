// tests/contact/rate-limit-config.test.ts

import { describe, expect, it, vi } from 'vitest'
import { getContactLimits, getInviteLimits, getSignInLimits } from '@/lib/rate-limit-config'

const NAMES = [
  'CONTACT_LIMIT_PER_IP_PER_HOUR',
  'CONTACT_LIMIT_PER_EMAIL_PER_HOUR',
  'CONTACT_LIMIT_TOTAL_PER_DAY',
  'INVITE_LIMIT_MAX',
  'INVITE_LIMIT_WINDOW_SECONDS',
  'SIGNIN_LIMIT_PER_EMAIL',
  'SIGNIN_LIMIT_PER_IP',
  'SIGNIN_LIMIT_WINDOW_MINUTES',
]

function stubLimits(values: Record<string, string>) {
  for (const name of NAMES) vi.stubEnv(name, values[name] ?? '')
}

describe('rate-limit config', () => {
  it('uses the defaults when the env is empty', () => {
    stubLimits({})

    expect(getContactLimits()).toEqual({ perIpPerHour: 5, perEmailPerHour: 3, totalPerDay: 100 })
    expect(getInviteLimits()).toEqual({ max: 1, windowMs: 60_000 })
    expect(getSignInLimits()).toEqual({ perEmail: 5, perIp: 30, windowMs: 900_000 })
  })

  it('reads overrides and converts seconds and minutes to milliseconds', () => {
    stubLimits({
      CONTACT_LIMIT_PER_IP_PER_HOUR: ' 10 ',
      CONTACT_LIMIT_PER_EMAIL_PER_HOUR: '4',
      CONTACT_LIMIT_TOTAL_PER_DAY: '500',
      INVITE_LIMIT_MAX: '3',
      INVITE_LIMIT_WINDOW_SECONDS: '120',
      SIGNIN_LIMIT_PER_EMAIL: '8',
      SIGNIN_LIMIT_PER_IP: '50',
      SIGNIN_LIMIT_WINDOW_MINUTES: '10',
    })

    expect(getContactLimits()).toEqual({ perIpPerHour: 10, perEmailPerHour: 4, totalPerDay: 500 })
    expect(getInviteLimits()).toEqual({ max: 3, windowMs: 120_000 })
    expect(getSignInLimits()).toEqual({ perEmail: 8, perIp: 50, windowMs: 600_000 })
  })

  it.each(['0', '-1', '2.5', 'abc', '1e3x'])('falls back to the default and logs for %j', (raw) => {
    stubLimits({ CONTACT_LIMIT_PER_EMAIL_PER_HOUR: raw })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(getContactLimits().perEmailPerHour).toBe(3)
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('CONTACT_LIMIT_PER_EMAIL_PER_HOUR'))
    consoleError.mockRestore()
  })
})
