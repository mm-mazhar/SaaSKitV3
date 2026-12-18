// app/(marketing)/contact/page.tsx

import { ContactForm } from '@/app/(marketing)/contact/_components/contact-form'
import { CopyField } from '@/app/(marketing)/_components/copy-field'
import {
  Accent,
  Annotation,
  DRAFTING_CONTAINER,
  DraftingPageHeader,
  SheetHeader,
} from '@/app/(marketing)/_components/drafting/drafting'
import { formatCompanyAddress, getCompanyDetails } from '@/lib/company'
import { APP_OFFICE_ADDRESS, APP_PHONE_1, APP_PHONE_2 } from '@/lib/constants'
import { CONTACT_TOPICS } from '@/lib/orpc/schemas/contact'
import { isContactCaptchaEnabled } from '@/lib/turnstile'
import { cn } from '@/lib/utils'
import { Mail, MapPin, Phone, type LucideIcon } from 'lucide-react'
import * as React from 'react'

function Channel({
  index,
  icon: Icon,
  title,
  note,
  children,
}: {
  index: string
  icon: LucideIcon
  title: string
  note: string
  children: React.ReactNode
}) {
  return (
    <div className='flex flex-col gap-5 border-r border-b p-6 md:p-8'>
      <div className='flex items-center justify-between'>
        <Annotation>Channel {index}</Annotation>
        <Icon aria-hidden='true' className='text-primary size-5 stroke-[1.5]' />
      </div>
      <h2 className='text-2xl font-semibold tracking-tight'>{title}</h2>
      <div className='flex flex-col gap-2'>{children}</div>
      <p className='text-muted-foreground mt-auto text-sm'>{note}</p>
    </div>
  )
}

export default function ContactPage() {
  const company = getCompanyDetails()
  const addressLines = formatCompanyAddress(company)
  // A fresh clone sets no address env vars; keep showing the template's
  // placeholder office and phones until the deployment provides its own.
  const usePlaceholderContact = addressLines.length === 0
  const phones = company.phone ? [company.phone] : usePlaceholderContact ? [APP_PHONE_1, APP_PHONE_2] : []

  const inboxes = [
    { label: CONTACT_TOPICS.general, email: company.contactEmail },
    { label: CONTACT_TOPICS.privacy, email: company.privacyEmail },
    { label: CONTACT_TOPICS.terms, email: company.termsEmail },
  ]

  return (
    <>
      <DraftingPageHeader
        sheet='A-401'
        label='Site office'
        title={
          <>
            Talk to the <Accent>team</Accent>.
          </>
        }
        description={`Send ${company.tradingName} a message with the form below, or write to the inbox that matches your request.`}
      />

      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        <div className={cn('grid border-t border-l', phones.length > 0 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          <Channel index='01' icon={Mail} title='Email' note='We respond to all emails within 24 hours.'>
            {inboxes.map((inbox) => (
              <div key={inbox.label} className='flex flex-col gap-1.5'>
                <Annotation>{inbox.label}</Annotation>
                <CopyField value={inbox.email} copyLabel={`Copy ${inbox.label.toLowerCase()} email address`} />
              </div>
            ))}
          </Channel>

          <Channel index='02' icon={MapPin} title='Office' note='Our registered business address.'>
            <address className='bg-background font-annotation rounded-sm border px-3 py-2 text-sm leading-relaxed whitespace-pre-line not-italic'>
              <span className='text-foreground font-medium'>{company.legalName}</span>
              {'\n'}
              {usePlaceholderContact ? APP_OFFICE_ADDRESS : addressLines.join('\n')}
            </address>
          </Channel>

          {phones.length > 0 ? (
            <Channel index='03' icon={Phone} title='Phone' note='We’re available Mon–Fri, 9am–5pm.'>
              {phones.map((phone, i) => (
                <CopyField
                  key={`${phone}-${i}`}
                  value={phone}
                  copyLabel={i === 0 ? 'Copy phone number' : 'Copy alternate phone number'}
                />
              ))}
            </Channel>
          ) : null}
        </div>
      </section>

      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        <SheetHeader
          sheet='A-402'
          label='Message'
          title={
            <>
              Send us a <Accent>message</Accent>.
            </>
          }
          description='Pick a topic so your message reaches the right inbox. We reply to the email address you enter.'
        />
        <div className='mt-10 md:grid md:grid-cols-12 md:gap-6'>
          <div className='md:col-span-9 md:col-start-4'>
            <ContactForm
              captchaSiteKey={
                isContactCaptchaEnabled() ? process.env.NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY?.trim() : undefined
              }
            />
          </div>
        </div>
      </section>
    </>
  )
}
