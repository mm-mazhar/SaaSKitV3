// app/(marketing)/_components/landing/pausable-ticker.tsx

'use client'

import { MotionToggle } from '@/app/(marketing)/_components/drafting/motion-toggle'
import { useReducedMotion } from 'motion/react'
import * as React from 'react'

/**
 * Marquee container with an explicit pause control. Hover and keyboard focus also pause
 * it (see `.testimonial-ticker` in globals.css); reduced motion stops it outright, so the
 * control is only offered when the ticker actually moves.
 */
export function PausableTicker({ children }: { children: React.ReactNode }) {
  const [paused, setPaused] = React.useState(false)
  const reduceMotion = useReducedMotion()

  return (
    <div className='testimonial-ticker relative overflow-hidden' data-paused={paused}>
      {reduceMotion ? null : (
        <div className='mb-2 hidden justify-end md:flex'>
          <MotionToggle paused={paused} onToggle={() => setPaused((value) => !value)} subject='testimonials' />
        </div>
      )}
      {children}
    </div>
  )
}
