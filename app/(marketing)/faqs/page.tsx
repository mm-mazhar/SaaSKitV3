// app/(marketing)/faqs/page.tsx

import {
  Accent,
  Annotation,
  DRAFTING_CONTAINER,
  DraftingPageHeader,
} from '@/app/(marketing)/_components/drafting/drafting'
import { FaqList } from '@/app/(marketing)/_components/FaqList'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default function FaqPage() {
  return (
    <>
      <DraftingPageHeader
        sheet='A-301'
        label='RFI log'
        title={
          <>
            Frequently asked <Accent>questions</Accent>.
          </>
        }
        description='Answers about workspaces, teams, billing, and how everything fits together.'
      />

      {/* The interactive list is the only client component on this page. */}
      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        <FaqList />

        <div className='mt-16 flex flex-col items-start gap-5 border-t pt-8 md:flex-row md:items-center md:justify-between'>
          <div>
            <Annotation>Open item</Annotation>
            <p className='mt-2 text-lg font-medium'>Still have a question we didn’t cover?</p>
          </div>
          <Button asChild size='lg' variant='outline' className='h-11 min-h-[44px] px-6 font-semibold'>
            <Link href='/contact'>Contact us</Link>
          </Button>
        </div>
      </section>
    </>
  )
}
