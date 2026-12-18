// app/not-found.tsx

import { Accent } from '@/app/(marketing)/_components/drafting/drafting'
import { STATUS_ACTION_CLASS, StatusSheet } from '@/app/(marketing)/_components/drafting/status-sheet'
import { Button } from '@/components/ui/button'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <StatusSheet
      status='404'
      sheet='E-404'
      label='Sheet missing'
      title={
        <>
          This page isn&apos;t in the <Accent>set</Accent>.
        </>
      }
      description='The link may be out of date, or the address has a typo. Head back to the home page, or tell us what you were looking for.'
      actions={
        <>
          <Button asChild size='lg' className={STATUS_ACTION_CLASS}>
            <Link href='/'>Back to home</Link>
          </Button>
          <Button asChild size='lg' variant='outline' className={STATUS_ACTION_CLASS}>
            <Link href='/contact'>Contact us</Link>
          </Button>
        </>
      }
    />
  )
}
