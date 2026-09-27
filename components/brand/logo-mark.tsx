// components/brand/logo-mark.tsx

import { cn } from '@/lib/utils'

/**
 * Brand mark: circle with stacked chevrons. Inline SVG drawn in `currentColor`, so it
 * follows the active scheme and mode; set the colour with a text utility (e.g. `text-primary`).
 *
 * Source of truth for every raster asset in /public/brand and the favicons; keep in sync
 * with /public/brand/logo-mark.svg.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox='0 0 64 64' fill='none' aria-hidden='true' className={cn('shrink-0', className)}>
      <circle cx='32' cy='32' r='28.25' stroke='currentColor' strokeWidth='3.5' />
      <path fill='currentColor' d='M32 13 45.5 33.5h-6.25L32 22.6 24.75 33.5H18.5Z' />
      <path fill='currentColor' d='M32 36.5 39.5 47.5h-3.9L32 42.1 28.4 47.5h-3.9Z' />
    </svg>
  )
}
