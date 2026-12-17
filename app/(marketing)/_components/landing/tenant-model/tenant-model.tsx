// app/(marketing)/_components/landing/tenant-model/tenant-model.tsx

'use client'

import { MotionToggle } from '@/app/(marketing)/_components/drafting/motion-toggle'
import { cn } from '@/lib/utils'
import { useReducedMotion } from 'motion/react'
import dynamic from 'next/dynamic'
import { useRef, useState } from 'react'
import { useInView } from 'react-intersection-observer'
import { CALLOUTS, CalloutLabel } from './callouts'
import { ModelSketch } from './model-sketch'
import { useThemePalette } from './use-theme-palette'

// three.js is ~150KB gzipped: load it client-side only, after first paint, and show the
// matching line drawing in the meantime so the layout never shifts.
const TenantModelScene = dynamic(() => import('./tenant-model-scene'), {
  ssr: false,
  loading: () => <ModelSketch />,
})

/**
 * Live 3D model of the multi-tenant structure (organizations → workspaces → members).
 * Decorative: the surrounding copy carries the meaning, so the drawing is exposed as one
 * image. The pause control sits beside it (an image role can't contain controls).
 */
export function TenantModel({ className }: { className?: string }) {
  const palette = useThemePalette()
  const reduceMotion = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const { ref, inView } = useInView({ rootMargin: '200px' })
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const animate = !reduceMotion

  return (
    <div ref={ref} className={cn('relative', className)}>
      <div
        role='img'
        aria-label='Diagram: each organization is a floor, its workspaces are rooms, and members work inside them.'
        className='absolute inset-0'
      >
        {palette ? (
          <>
            {/* Paused and offscreen share one path: stop rendering, keep the current frame. */}
            <TenantModelScene
              palette={palette}
              animate={animate}
              visible={inView && !paused}
              labelRefs={labelRefs}
            />
            {/* Outside the canvas so labels can extend past its edge without clipping. */}
            {CALLOUTS.map((callout, index) => (
              <CalloutLabel
                key={callout.index}
                callout={callout}
                ref={(node) => void (labelRefs.current[index] = node)}
              />
            ))}
          </>
        ) : (
          <ModelSketch />
        )}
      </div>

      {/* Reduced-motion visitors already get a still frame, so the control only exists when it moves. */}
      {palette && animate ? (
        <MotionToggle
          paused={paused}
          onToggle={() => setPaused((value) => !value)}
          subject='3D model animation'
          className='absolute bottom-0 left-0'
        />
      ) : null}
    </div>
  )
}
