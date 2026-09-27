// app/(marketing)/_components/landing/construction-sequence.tsx

'use client'

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { motion, MotionConfig } from 'motion/react'
import Link from 'next/link'
import { Accent, Annotation, HATCH_CLASS, SheetHeader } from '@/app/(marketing)/_components/drafting/drafting'

const PHASES = [
  {
    title: 'Spin up an organization',
    elapsed: 'T+00:01',
    points: [
      'Sign up and an organization is created automatically.',
      "Add your first workspace within the free plan's limit.",
      'Everything is scoped to your organization from the start.',
    ],
  },
  {
    title: 'Invite your team, assign workspaces',
    elapsed: 'T+00:05',
    points: [
      'Invite admins and members by email.',
      'Choose exactly which workspaces each person can access.',
      'Change roles and access at any time.',
    ],
  },
  {
    title: 'Turn on billing and ship',
    elapsed: 'T+00:13',
    points: [
      'Pick a plan and let Stripe handle checkout and renewals.',
      'Workspace limits and credits update automatically per plan.',
      'Focus on your product instead of billing plumbing.',
    ],
  },
]

export function ConstructionSequence({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <section
      id='how-it-works'
      className={cn('mx-auto scroll-mt-24 px-4 py-24 sm:px-6 md:py-32 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}
    >
      <SheetHeader
        sheet='A-104'
        label='Construction sequence'
        title={
          <>
            From signup to paying customer, in <Accent>three phases</Accent>.
          </>
        }
      />

      <MotionConfig reducedMotion='user'>
        <ol className='relative mt-16 grid gap-10 lg:grid-cols-3 lg:gap-0'>
          {/* Datum line the phases hang from (desktop). */}
          <span aria-hidden='true' className='bg-border absolute top-[7px] right-0 left-0 hidden h-px lg:block' />

          {PHASES.map((phase, index) => (
            <motion.li
              key={phase.title}
              initial={{ opacity: 0.35, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.6, delay: index * 0.15, ease: [0.2, 0.7, 0.2, 1] }}
              className='relative lg:pr-10'
            >
              <span
                aria-hidden='true'
                className='border-primary bg-background relative z-10 block size-[15px] rounded-full border-2'
              />
              <div className='mt-6 flex items-baseline justify-between gap-4'>
                <Annotation>Phase {String(index + 1).padStart(2, '0')}</Annotation>
                <Annotation className='text-foreground'>{phase.elapsed}</Annotation>
              </div>
              {/* Two lines reserved on desktop so the checklists below stay aligned across phases. */}
              <h3 className='mt-3 text-2xl font-semibold tracking-tight text-balance lg:min-h-[2lh]'>{phase.title}</h3>
              <ul className={cn('mt-5 flex flex-col gap-2 rounded-md border p-4', HATCH_CLASS)}>
                {phase.points.map((point) => (
                  <li key={point} className='text-muted-foreground flex gap-3 text-sm leading-relaxed'>
                    <span aria-hidden='true' className='text-primary'>
                      —
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </motion.li>
          ))}
        </ol>
      </MotionConfig>

      <div className='mt-14'>
        <Button asChild size='lg' className='h-11 min-h-[44px] px-6 font-semibold'>
          <Link href={isAuthenticated ? '/dashboard' : '/get-started'}>
            {isAuthenticated ? 'Dashboard' : 'Get Started'}
          </Link>
        </Button>
      </div>
    </section>
  )
}
