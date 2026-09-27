// app/(marketing)/_components/drafting/fonts.ts

import { IBM_Plex_Mono, Instrument_Serif } from 'next/font/google'

// Loaded by the marketing layout rather than the root layout, so dashboard and admin
// routes never preload them.
const accentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--drafting-font-serif',
})

// Only small annotation labels use it, so it isn't worth a preload on every route;
// the label briefly renders in the system mono fallback instead.
const annotationMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--drafting-font-mono',
  preload: false,
})

/** Apply on the marketing root; enables the `font-accent` and `font-annotation` utilities. */
export const DRAFTING_FONT_VARIABLES = `${accentSerif.variable} ${annotationMono.variable}`
