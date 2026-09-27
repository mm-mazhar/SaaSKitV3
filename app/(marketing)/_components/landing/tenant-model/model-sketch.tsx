// app/(marketing)/_components/landing/tenant-model/model-sketch.tsx

import { cn } from '@/lib/utils'

// Isometric projection of the same stacked-floor composition the 3D scene renders.
const COS30 = Math.cos(Math.PI / 6)
const SIN30 = 0.5
const SCALE = 28

function iso(x: number, y: number, z: number) {
  return [(x - z) * COS30 * SCALE, ((x + z) * SIN30 - y) * SCALE] as const
}

function plate(y: number) {
  const corners = [
    [-3.2, -2.2],
    [3.2, -2.2],
    [3.2, 2.2],
    [-3.2, 2.2],
  ]
  return corners.map(([x, z]) => iso(x, y, z).join(',')).join(' ')
}

const FLOORS = [0, 1.6, 3.2]

/**
 * Static line drawing of the tenant model. Shown while the WebGL scene loads and
 * instead of it when WebGL is unavailable, so the hero never has an empty hole.
 */
export function ModelSketch({ className }: { className?: string }) {
  return (
    <svg viewBox='-260 -230 520 360' className={cn('text-foreground size-full', className)} aria-hidden='true'>
      <g fill='none' stroke='currentColor' strokeWidth='1' vectorEffect='non-scaling-stroke'>
        {FLOORS.map((y, index) => (
          <polygon
            key={y}
            points={plate(y)}
            className={index === FLOORS.length - 1 ? 'fill-primary/10' : 'fill-background'}
            strokeOpacity={0.7}
          />
        ))}
        {[
          [-3.2, -2.2],
          [3.2, -2.2],
          [3.2, 2.2],
          [-3.2, 2.2],
        ].map(([x, z]) => {
          const [x1, y1] = iso(x, 0, z)
          const [x2, y2] = iso(x, FLOORS[FLOORS.length - 1], z)
          return <line key={`${x}${z}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity={0.25} strokeDasharray='3 4' />
        })}
      </g>
    </svg>
  )
}
