// app/global-error.tsx

'use client'

import { Accent } from '@/app/(marketing)/_components/drafting/drafting'
import { STATUS_ACTION_CLASS, StatusSheet } from '@/app/(marketing)/_components/drafting/status-sheet'
import { Button } from '@/components/ui/button'
import { DEFAULT_COLOR_SCHEME, NEXT_PUBLIC_SITE_NAME } from '@/lib/constants'
import { useEffect } from 'react'

import './globals.css'

/**
 * Same resolution as the root layout's theme-init script, plus next-themes'
 * stored 'system' value. Self-contained so it can also be inlined as a string.
 */
function applyStoredTheme() {
  try {
    let theme = localStorage.getItem('app-theme')
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    document.documentElement.classList.remove('light', 'dark')
    document.documentElement.classList.add(theme)
  } catch {
    // Storage blocked: keep the light default.
  }
}

/**
 * Replaces the root layout when it throws, so the ThemeProvider and the user's
 * saved scheme are gone. The inline script themes server-rendered HTML before
 * paint; the effect covers a client-side render, where React does not run
 * inserted scripts. As in `error.tsx`, the error itself is never rendered.
 */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(applyStoredTheme, [])

  return (
    <html lang='en' suppressHydrationWarning>
      <head>
        <title>{`Something went wrong | ${NEXT_PUBLIC_SITE_NAME}`}</title>
        <meta name='robots' content='noindex' />
        <script dangerouslySetInnerHTML={{ __html: `(${applyStoredTheme.toString()})()` }} />
      </head>
      <body className={`${DEFAULT_COLOR_SCHEME} font-sans antialiased`}>
        <StatusSheet
          status='500'
          sheet='E-500'
          label='Load failure'
          title={
            <>
              Something went <Accent>wrong</Accent> on our side.
            </>
          }
          description="We couldn't load the site just now. Try again, and if it keeps happening, come back in a few minutes."
          actions={
            <>
              <Button type='button' size='lg' className={STATUS_ACTION_CLASS} onClick={() => retry()}>
                Try again
              </Button>
              <Button asChild size='lg' variant='outline' className={STATUS_ACTION_CLASS}>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the root layout failed, so force a full page load */}
                <a href='/'>Back to home</a>
              </Button>
            </>
          }
        />
      </body>
    </html>
  )
}
