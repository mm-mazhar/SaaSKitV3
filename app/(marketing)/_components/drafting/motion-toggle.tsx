// app/(marketing)/_components/drafting/motion-toggle.tsx

'use client'

import { cn } from '@/lib/utils'
import { Pause, Play } from 'lucide-react'

interface MotionToggleProps {
  paused: boolean
  onToggle: () => void
  /** What is moving, for the accessible name: "Pause {subject}". */
  subject: string
  className?: string
}

/**
 * Pause/play control for auto-moving decoration (WCAG 2.2.2 Pause, Stop, Hide).
 * The accessible name states the action the button will take.
 */
export function MotionToggle({ paused, onToggle, subject, className }: MotionToggleProps) {
  const Icon = paused ? Play : Pause
  return (
    <button
      type='button'
      onClick={onToggle}
      aria-label={`${paused ? 'Play' : 'Pause'} ${subject}`}
      className={cn(
        'font-annotation text-muted-foreground hover:text-foreground bg-background/85 inline-flex min-h-[44px] items-center gap-2 rounded-sm border px-3 text-[11px] tracking-[0.14em] uppercase backdrop-blur-sm transition-colors',
        'focus-visible:ring-ring/50 focus-visible:border-ring outline-none focus-visible:ring-[3px]',
        className
      )}
    >
      <Icon aria-hidden='true' className='size-3.5 stroke-[1.5]' />
      {paused ? 'Play' : 'Pause'}
    </button>
  )
}
