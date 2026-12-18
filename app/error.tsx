// app/error.tsx

'use client'

import { Accent } from '@/app/(marketing)/_components/drafting/drafting'
import { STATUS_ACTION_CLASS, StatusSheet } from '@/app/(marketing)/_components/drafting/status-sheet'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

/**
 * Error boundary for everything below the root layout. The `error` prop is
 * deliberately not read: its message and digest are for server logs, not
 * visitors. Production already redacts Server Component errors, but errors
 * thrown in Client Components arrive with their original message.
 */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <StatusSheet
      status='500'
      sheet='E-500'
      label='Load failure'
      title={
        <>
          Something went <Accent>wrong</Accent> on our side.
        </>
      }
      description="We couldn't finish loading this page. Try again, and if it keeps happening, head back to the home page."
      actions={
        <>
          <Button type='button' size='lg' className={STATUS_ACTION_CLASS} onClick={() => retry()}>
            Try again
          </Button>
          <Button asChild size='lg' variant='outline' className={STATUS_ACTION_CLASS}>
            <Link href='/'>Back to home</Link>
          </Button>
        </>
      }
    />
  )
}
