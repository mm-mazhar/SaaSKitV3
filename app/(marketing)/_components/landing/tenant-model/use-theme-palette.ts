// app/(marketing)/_components/landing/tenant-model/use-theme-palette.ts

'use client'

import { useMemo, useSyncExternalStore } from 'react'

/**
 * Scene colours as sRGB hex strings (`#rrggbb`), which three.js accepts anywhere it takes
 * a color. Deliberately plain strings: importing anything from `three` here would pull
 * three's core (~100KB gzipped) into the landing page's eager bundle, because this hook
 * runs outside the lazily loaded scene chunk.
 */
export type ModelPalette = {
  /** Line work: --foreground */
  ink: string
  /** Surfaces: --background */
  paper: string
  /** Highlights: --primary */
  accent: string
  /** Secondary lines and grid: --muted-foreground */
  muted: string
}

const TOKENS = ['--foreground', '--background', '--primary', '--muted-foreground'] as const

// The scheme (`theme-*` on <body>) and the mode (`light`/`dark` on <html>) both drive
// the tokens, so either class changing means the palette must be re-read.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

// A string snapshot is value-comparable, so React only re-renders when a token really changed.
function getSnapshot() {
  const styles = getComputedStyle(document.body)
  return TOKENS.map((token) => styles.getPropertyValue(token).trim()).join('|')
}

function getServerSnapshot() {
  return ''
}

/**
 * Tokens are authored in OKLCH, which three.js can't parse. Painting one pixel with the
 * value lets the browser do the colour conversion; the result is read back as sRGB hex.
 */
function toSrgbHex(ctx: CanvasRenderingContext2D, cssColor: string) {
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = '#808080'
  ctx.fillStyle = cssColor
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

/** Live palette for the 3D scene, derived from the active scheme and colour mode. */
export function useThemePalette(): ModelPalette | null {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return useMemo(() => {
    if (!snapshot) return null
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    const [ink, paper, accent, muted] = snapshot.split('|').map((value) => toSrgbHex(ctx, value))
    return { ink, paper, accent, muted }
  }, [snapshot])
}
