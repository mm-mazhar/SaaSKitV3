// lib/company.ts

/**
 * Public company details for this deployment, read from env so each
 * deployment sets its own legal name, address, and contact inboxes.
 *
 * These values are rendered into public pages, so they must never hold a
 * secret. They deliberately have no NEXT_PUBLIC_ prefix: read them on the
 * server and pass only the fields a client component needs as props.
 * Server-rendered pages pick up a change only after a redeploy.
 */
export function getCompanyDetails() {
  return {
    legalName: process.env.PUBLIC_LEGAL_NAME_PARENT?.trim() || 'SaaSKitv3 LLC',
    tradingName: process.env.PUBLIC_LEGAL_NAME_AS_DBA?.trim() || 'SaaSKitv3',
    addressLine1: process.env.PUBLIC_LEGAL_ADDRESS_LINE1?.trim() || '',
    city: process.env.PUBLIC_LEGAL_CITY?.trim() || '',
    state: process.env.PUBLIC_LEGAL_STATE?.trim() || '',
    zip: process.env.PUBLIC_LEGAL_ZIP?.trim() || '',
    country: process.env.PUBLIC_LEGAL_COUNTRY?.trim() || '',
    phone: process.env.PUBLIC_CONTACT_PHONE?.trim() || '',
    privacyEmail: process.env.EMAIL_PRIVACY?.trim() || 'privacy@saaskitv3.com',
    contactEmail: process.env.EMAIL_CONTACT?.trim() || 'contact-us@saaskitv3.com',
    termsEmail: process.env.EMAIL_TERMS?.trim() || 'terms@saaskitv3.com',
  }
}

export type CompanyDetails = ReturnType<typeof getCompanyDetails>

/**
 * Postal address as display lines: street, then "city, state zip", then
 * country. Empty parts are dropped, so an unset address returns [].
 */
export function formatCompanyAddress(company: CompanyDetails): string[] {
  const cityState = [company.city, company.state].filter(Boolean).join(', ')
  const locality = [cityState, company.zip].filter(Boolean).join(' ')
  return [company.addressLine1, locality, company.country].filter(Boolean)
}
