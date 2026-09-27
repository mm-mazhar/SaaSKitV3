// app/(marketing)/contact/page.tsx

import { CopyField } from '@/app/(marketing)/_components/copy-field'
import {
  Accent,
  Annotation,
  DRAFTING_CONTAINER,
  DraftingPageHeader,
} from '@/app/(marketing)/_components/drafting/drafting'
import { APP_EMAIL, APP_OFFICE_ADDRESS, APP_PHONE_1, APP_PHONE_2, NEXT_PUBLIC_SITE_NAME } from '@/lib/constants'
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
        description={`Contact the support team at ${NEXT_PUBLIC_SITE_NAME}.`}
      />

      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        <div className='grid border-t border-l md:grid-cols-3'>
          <Channel index='01' icon={Mail} title='Email' note='We respond to all emails within 24 hours.'>
            <CopyField value={APP_EMAIL} copyLabel='Copy email address' />
          </Channel>

          <Channel index='02' icon={MapPin} title='Office' note='Drop by our office for a chat.'>
            <address className='bg-background font-annotation rounded-sm border px-3 py-2 text-sm leading-relaxed whitespace-pre-line not-italic'>
              {APP_OFFICE_ADDRESS}
            </address>
          </Channel>

          <Channel index='03' icon={Phone} title='Phone' note='We’re available Mon–Fri, 9am–5pm.'>
            <CopyField value={APP_PHONE_1} copyLabel='Copy phone number' />
            <CopyField value={APP_PHONE_2} copyLabel='Copy alternate phone number' />
          </Channel>
        </div>
      </section>
    </>
  )
}
