// app/(marketing)/_components/landing/tenant-model/callouts.tsx

import * as React from 'react'

export type CalloutAnchor = {
  index: string
  kind: string
  name: string
  /** Which floor the anchor rides on (0 = ground floor); it moves with the exploded view. */
  floor: number
  /** Position within that floor, in world units. */
  position: [number, number, number]
}

/** Callouts shared by the WebGL scene (anchors) and the DOM overlay (labels). */
export const CALLOUTS: CalloutAnchor[] = [
  { index: '01', kind: 'Tenant', name: 'Acme Inc.', floor: 2, position: [3.2, 0.1, -2.2] },
  { index: '02', kind: 'Workspace', name: 'Client Onboarding', floor: 2, position: [-1.9, 0.75, -0.9] },
  { index: '03', kind: 'Members', name: 'Owner · Admin · Member', floor: 0, position: [2.4, 0.4, 1.1] },
]

/**
 * Leader line + label. Rendered as ordinary DOM next to the canvas (not inside it), so
 * it is never clipped by the canvas and follows the theme tokens like the rest of the page.
 * The scene positions it each frame by writing a transform to `ref`.
 */
export function CalloutLabel({ callout, ref }: { callout: CalloutAnchor; ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      aria-hidden='true'
      className='pointer-events-none absolute top-0 left-0 hidden opacity-0 transition-opacity duration-500 select-none data-[placed=true]:opacity-100 sm:block'
    >
      <div className='flex -translate-y-1/2 items-center gap-2 whitespace-nowrap'>
        <span className='bg-foreground size-1.5 rounded-full' />
        <span className='bg-foreground/40 h-px w-8' />
        <span className='bg-background/85 flex items-center gap-2 rounded-sm border px-2 py-1 backdrop-blur-sm'>
          <span className='font-annotation text-muted-foreground text-[10px] tracking-[0.18em] uppercase'>
            {callout.index} · {callout.kind}
          </span>
          <span className='text-foreground text-xs font-medium'>{callout.name}</span>
        </span>
      </div>
    </div>
  )
}
