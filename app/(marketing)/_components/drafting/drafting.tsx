// app/(marketing)/_components/drafting/drafting.tsx

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { cn } from '@/lib/utils'
import * as React from 'react'
import styles from './drafting.module.css'

/** Page-width container shared by every drafting-set section. */
export const DRAFTING_CONTAINER = cn('mx-auto w-full px-4 sm:px-6 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)

/** Small-caps drawing annotation: sheet numbers, coordinates, callout text. */
export function Annotation({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn('font-annotation text-muted-foreground text-[11px] tracking-[0.18em] uppercase', className)}
      {...props}
    />
  )
}

/** Numbered keynote marker, as used on architectural drawings. */
export function Keynote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'font-annotation border-primary bg-background text-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium',
        className
      )}
    >
      {children}
    </span>
  )
}

/** Dimension line with end ticks and a centred label. Decorative. */
export function Dimension({ label, className }: { label: string; className?: string }) {
  return (
    <div aria-hidden='true' className={cn(styles.dimension, styles.dimensionEnds, className)}>
      <Annotation>{label}</Annotation>
    </div>
  )
}

/** Tick-marked ruler aligned to the sheet grid. Decorative. */
export function Ruler({ className }: { className?: string }) {
  return <div aria-hidden='true' className={cn(styles.ruler, className)} />
}

/** Engineering-paper grid backdrop. Place inside a `relative isolate` parent. */
export function SheetGrid({ fade = true, className }: { fade?: boolean; className?: string }) {
  return (
    <div
      aria-hidden='true'
      className={cn('pointer-events-none absolute inset-0 -z-10', styles.sheet, fade && styles.sheetFade, className)}
    />
  )
}

export const HATCH_CLASS = styles.hatch

/** Page-load rise-in; stagger siblings with `style={riseDelay(120)}`. */
export const RISE_CLASS = styles.rise

export function riseDelay(ms: number): React.CSSProperties {
  // Custom properties aren't part of CSSProperties' index; this is the one typed seam.
  return { '--delay': `${ms}ms` } as React.CSSProperties
}

interface SheetHeaderProps {
  sheet: string
  label: string
  title: React.ReactNode
  description?: string
  className?: string
}

/** Section heading styled as a drawing-sheet header: `A-102 · SPECIFICATION`, h2, lede. */
export function SheetHeader({ sheet, label, title, description, className }: SheetHeaderProps) {
  return (
    <div className={cn('grid gap-6 border-t pt-6 md:grid-cols-12', className)}>
      <div className='md:col-span-3'>
        <Annotation>
          <span className='text-foreground'>{sheet}</span> · {label}
        </Annotation>
      </div>
      <div className='flex flex-col gap-4 md:col-span-9'>
        <h2 className='max-w-3xl text-4xl leading-[1.05] font-semibold text-balance md:text-5xl'>{title}</h2>
        {description ? (
          <p className='text-muted-foreground max-w-2xl text-base leading-relaxed md:text-lg'>{description}</p>
        ) : null}
      </div>
    </div>
  )
}

/** Italic serif accent for one word in a heading. */
export function Accent({ children }: { children: React.ReactNode }) {
  return (
    <em className='font-accent decoration-primary font-normal tracking-normal underline decoration-2 underline-offset-[0.18em]'>
      {children}
    </em>
  )
}

interface TitleBlockProps {
  items: [label: string, value: React.ReactNode][]
  /** Purely decorative blocks (sheet metadata) are hidden from assistive tech. */
  decorative?: boolean
  className?: string
}

/** Architectural title block: a ruled grid of label/value cells. */
export function TitleBlock({ items, decorative = false, className }: TitleBlockProps) {
  return (
    <dl aria-hidden={decorative ? 'true' : undefined} className={cn('grid grid-cols-2 border-t border-l', className)}>
      {items.map(([label, value]) => (
        <div key={label} className='border-r border-b px-3 py-2'>
          <dt>
            <Annotation className='text-[10px]'>{label}</Annotation>
          </dt>
          <dd className='text-sm font-medium'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

interface DraftingPageHeaderProps {
  sheet: string
  label: string
  title: React.ReactNode
  description?: React.ReactNode
  className?: string
}

/** Page intro for secondary marketing pages: sheet number, ruler, h1 and lede over the grid. */
export function DraftingPageHeader({ sheet, label, title, description, className }: DraftingPageHeaderProps) {
  return (
    <header className={cn('relative isolate pt-28 pb-12 md:pt-36 md:pb-16', className)}>
      <SheetGrid />
      <div className={DRAFTING_CONTAINER}>
        <div aria-hidden='true' className='flex items-end justify-between gap-4'>
          <Annotation>
            <span className='text-foreground'>{sheet}</span> · {label}
          </Annotation>
          <Annotation className='hidden sm:inline'>Rev 3</Annotation>
        </div>
        <Ruler className='mt-3' />
        <h1
          className={cn(
            'mt-12 max-w-4xl text-5xl leading-none font-semibold tracking-[-0.035em] text-balance md:text-7xl',
            RISE_CLASS
          )}
        >
          {title}
        </h1>
        {description ? (
          <p
            className={cn('text-muted-foreground mt-6 max-w-2xl text-lg leading-relaxed', RISE_CLASS)}
            style={riseDelay(100)}
          >
            {description}
          </p>
        ) : null}
      </div>
    </header>
  )
}
