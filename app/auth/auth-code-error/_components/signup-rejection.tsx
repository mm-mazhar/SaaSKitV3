// app/auth/auth-code-error/_components/signup-rejection.tsx

'use client'

import { knownSignupRejection } from '@/lib/signup-messages'
import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

const getHash = () => window.location.hash
const getServerHash = () => ''

/**
 * When our Before User Created hook rejects a Google sign-up, Supabase sends
 * the visitor here with the reason in the URL hash. Only our own messages are
 * shown; anything else in the hash is ignored, since anyone can craft a link.
 */
export function SignupRejection({ fallback }: { fallback: string }) {
  const message = knownSignupRejection(useSyncExternalStore(subscribe, getHash, getServerHash))
  return <p className='text-muted-foreground mb-4'>{message ?? fallback}</p>
}
