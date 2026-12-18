// app/(marketing)/_components/drafting/status-sheet.tsx

import { cn } from '@/lib/utils'
import * as React from 'react'
import {
  Annotation,
  Dimension,
  DRAFTING_CONTAINER,
  HATCH_CLASS,
  RISE_CLASS,
  Ruler,
  SheetGrid,
  TitleBlock,
  riseDelay,
} from './drafting'
import { DRAFTING_FONT_VARIABLES } from './fonts'

/** Shared sizing for status-page actions: the 44px floor is the touch-target minimum. */
export const STATUS_ACTION_CLASS = 'h-11 min-h-[44px] px-6 font-semibold'

interface StatusSheetProps {
  /** HTTP status shown as the drawing's detail number (md and up). */
  status: '404' | '500'
  sheet: string
  label: string
  title: React.ReactNode
  description: string
  /** Buttons or links; give each `STATUS_ACTION_CLASS`. */
  actions: React.ReactNode
}

/**
 * Full-page status sheet for 404 and 500 pages. It renders outside the marketing
 * layout (root `not-found`, `error`, `global-error`), so it carries its own fonts
 * and fills the viewport itself. It takes copy only: never pass it error details.
 */
export function StatusSheet({ status, sheet, label, title, description, actions }: StatusSheetProps) {
  return (
    <main className={cn('relative isolate flex min-h-svh flex-col justify-center py-16', DRAFTING_FONT_VARIABLES)}>
      <SheetGrid />
      <div className={DRAFTING_CONTAINER}>
        <div aria-hidden='true' className='flex items-end justify-between gap-4'>
          <Annotation>
            <span className='text-foreground'>{sheet}</span> · {label}
          </Annotation>
          <Annotation className='hidden sm:inline'>Rev 3</Annotation>
        </div>
        <Ruler className='mt-3' />

        <div className='mt-12 grid gap-12 md:grid-cols-12 md:items-end'>
          <div className='flex flex-col gap-6 md:col-span-7'>
            <h1
              className={cn(
                'max-w-3xl text-5xl leading-none font-semibold tracking-[-0.035em] text-balance md:text-6xl',
                RISE_CLASS
              )}
            >
              {title}
            </h1>
            <p
              className={cn('text-muted-foreground max-w-xl text-lg leading-relaxed', RISE_CLASS)}
              style={riseDelay(100)}
            >
              {description}
            </p>
            <div className={cn('mt-2 flex flex-col gap-3 sm:flex-row', RISE_CLASS)} style={riseDelay(200)}>
              {actions}
            </div>
          </div>

          <div aria-hidden='true' className={cn('hidden md:col-span-5 md:block', RISE_CLASS)} style={riseDelay(150)}>
            <div className={cn('rounded-md border p-6', HATCH_CLASS)}>
              <Annotation>Detail {status}</Annotation>
              <p className='font-annotation text-primary mt-4 text-[clamp(4.5rem,14vw,8rem)] leading-none font-medium tracking-tight'>
                {status}
              </p>
              <Dimension label={`Status ${status}`} className='mt-6' />
            </div>
            <TitleBlock
              decorative
              className='mt-6'
              items={[
                ['Sheet', sheet],
                ['Status', status],
                ['Scale', '1 : 1'],
                ['Rev', '3'],
              ]}
            />
          </div>
        </div>
      </div>
    </main>
  )
}
