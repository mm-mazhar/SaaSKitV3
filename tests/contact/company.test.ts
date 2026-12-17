// tests/contact/company.test.ts

import { describe, expect, it, vi } from 'vitest'
import { formatCompanyAddress, getCompanyDetails } from '@/lib/company'

const COMPANY_ENV = [
  'PUBLIC_LEGAL_NAME_PARENT',
  'PUBLIC_LEGAL_NAME_AS_DBA',
  'PUBLIC_LEGAL_ADDRESS_LINE1',
  'PUBLIC_LEGAL_CITY',
  'PUBLIC_LEGAL_STATE',
  'PUBLIC_LEGAL_ZIP',
  'PUBLIC_LEGAL_COUNTRY',
  'PUBLIC_CONTACT_PHONE',
  'EMAIL_PRIVACY',
  'EMAIL_CONTACT',
  'EMAIL_TERMS',
] as const

function stubCompanyEnv(values: Partial<Record<(typeof COMPANY_ENV)[number], string>>) {
  for (const name of COMPANY_ENV) vi.stubEnv(name, values[name] ?? '')
}

describe('getCompanyDetails', () => {
  it('applies defaults when the env is empty', () => {
    stubCompanyEnv({})

    expect(getCompanyDetails()).toEqual({
      legalName: 'SaaSKitv3 LLC',
      tradingName: 'SaaSKitv3',
      addressLine1: '',
      city: '',
      state: '',
      zip: '',
      country: '',
      phone: '',
      privacyEmail: 'privacy@saaskitv3.com',
      contactEmail: 'contact-us@saaskitv3.com',
      termsEmail: 'terms@saaskitv3.com',
    })
  })

  it('treats whitespace-only values as unset', () => {
    stubCompanyEnv({ PUBLIC_LEGAL_NAME_PARENT: '   ', EMAIL_CONTACT: '\t' })

    const company = getCompanyDetails()
    expect(company.legalName).toBe('SaaSKitv3 LLC')
    expect(company.contactEmail).toBe('contact-us@saaskitv3.com')
  })

  it('trims env values and lets them override the defaults', () => {
    stubCompanyEnv({
      PUBLIC_LEGAL_NAME_PARENT: '  Acme Holdings LLC ',
      PUBLIC_LEGAL_NAME_AS_DBA: ' Acme ',
      PUBLIC_LEGAL_ADDRESS_LINE1: ' 1 Main St ',
      PUBLIC_LEGAL_CITY: ' Springfield ',
      PUBLIC_LEGAL_STATE: ' IL ',
      PUBLIC_LEGAL_ZIP: ' 62701 ',
      PUBLIC_LEGAL_COUNTRY: ' United States ',
      PUBLIC_CONTACT_PHONE: ' +1 555 0100 ',
      EMAIL_PRIVACY: ' privacy@acme.test ',
      EMAIL_CONTACT: ' hello@acme.test ',
      EMAIL_TERMS: ' legal@acme.test ',
    })

    expect(getCompanyDetails()).toEqual({
      legalName: 'Acme Holdings LLC',
      tradingName: 'Acme',
      addressLine1: '1 Main St',
      city: 'Springfield',
      state: 'IL',
      zip: '62701',
      country: 'United States',
      phone: '+1 555 0100',
      privacyEmail: 'privacy@acme.test',
      contactEmail: 'hello@acme.test',
      termsEmail: 'legal@acme.test',
    })
  })
})

describe('formatCompanyAddress', () => {
  it('formats street, "city, state zip", and country lines', () => {
    stubCompanyEnv({
      PUBLIC_LEGAL_ADDRESS_LINE1: '1 Main St',
      PUBLIC_LEGAL_CITY: 'Springfield',
      PUBLIC_LEGAL_STATE: 'IL',
      PUBLIC_LEGAL_ZIP: '62701',
      PUBLIC_LEGAL_COUNTRY: 'United States',
    })

    expect(formatCompanyAddress(getCompanyDetails())).toEqual(['1 Main St', 'Springfield, IL 62701', 'United States'])
  })

  it('drops empty parts and returns no lines when the address is unset', () => {
    stubCompanyEnv({ PUBLIC_LEGAL_CITY: 'London', PUBLIC_LEGAL_ZIP: 'EC1A 1BB' })
    expect(formatCompanyAddress(getCompanyDetails())).toEqual(['London EC1A 1BB'])

    stubCompanyEnv({})
    expect(formatCompanyAddress(getCompanyDetails())).toEqual([])
  })
})
