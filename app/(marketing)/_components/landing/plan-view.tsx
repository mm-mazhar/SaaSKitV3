// app/(marketing)/_components/landing/plan-view.tsx

'use client'

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { cn } from '@/lib/utils'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import Image from 'next/image'
import { useRef } from 'react'
import { Accent, Keynote, SheetHeader, TitleBlock } from '@/app/(marketing)/_components/drafting/drafting'

// One screenshot for both modes: /HeroDark-02.png is a different product screen, so the
// keynotes below (which describe this dashboard) would point at the wrong things in light mode.
const DASHBOARD_IMAGE_PATH = '/HeroDark-03.png'
const SCREENSHOT_ALT = 'The SaaS Kit dashboard: organization switcher, KPI cards, visitor analytics and a documents table'

// Keynote anchors as a percentage of the screenshot, matched to its layout.
const KEYNOTES = [
  { id: '1', label: 'Org & workspace switcher', detail: 'Tenant-scoped navigation', left: '13%', top: '4%' },
  { id: '2', label: 'KPI readouts', detail: 'Revenue, customers, accounts', left: '42%', top: '8%' },
  { id: '3', label: 'Analytics', detail: 'Visitors over time', left: '62%', top: '44%' },
  { id: '4', label: 'Data table', detail: 'Sortable, per-workspace', left: '46%', top: '80%' },
]

export function PlanView() {
  const frameRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  // The sheet starts tilted back like a drawing on a table and lies flat as it reaches mid-screen.
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ['start end', 'center center'] })
  const rotateX = useTransform(scrollYProgress, [0, 1], [26, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1])

  return (
    <section className={cn('mx-auto px-4 py-24 sm:px-6 md:py-32 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}>
      <SheetHeader
        sheet='A-102'
        label='Plan view'
        title={
          <>
            The whole product, <Accent>already drawn</Accent>.
          </>
        }
        description='A working dashboard ships in the box: tenant switching, analytics, and data views scoped to the workspace a member is allowed to see.'
      />

      <div className='mt-14 [perspective:1600px]'>
        <motion.div
          ref={frameRef}
          style={reduceMotion ? undefined : { rotateX, scale, transformOrigin: '50% 100%' }}
          className='bg-card relative rounded-xl border p-2 shadow-[0_40px_80px_-40px_color-mix(in_oklab,var(--foreground)_35%,transparent)] md:p-3'
        >
          <div className='relative'>
            <Image
              className='relative aspect-15/8 w-full rounded-lg object-contain object-top'
              src={DASHBOARD_IMAGE_PATH}
              alt={SCREENSHOT_ALT}
              width='2700'
              height='1440'
            />
            {KEYNOTES.map((note) => (
              <span
                key={note.id}
                aria-hidden='true'
                className='absolute hidden -translate-x-1/2 -translate-y-1/2 sm:block'
                style={{ left: note.left, top: note.top }}
              >
                <span className='bg-primary/25 absolute inset-0 animate-ping rounded-full motion-reduce:hidden' />
                <Keynote className='relative shadow-sm'>{note.id}</Keynote>
              </span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Legend + title block, as on a drawing sheet */}
      <div className='mt-8 grid gap-6 md:grid-cols-12'>
        <ol className='grid gap-4 sm:grid-cols-2 md:col-span-8'>
          {KEYNOTES.map((note) => (
            <li key={note.id} className='flex items-start gap-3'>
              <Keynote>{note.id}</Keynote>
              <div>
                <p className='text-sm font-medium'>{note.label}</p>
                <p className='text-muted-foreground text-sm'>{note.detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <TitleBlock
          decorative
          className='self-start md:col-span-4'
          items={[
            ['Project', 'SaaS Kit V3'],
            ['Sheet', 'A-102'],
            ['Drawn', 'Next.js 16'],
            ['Checked', 'TypeScript'],
          ]}
        />
      </div>
    </section>
  )
}
