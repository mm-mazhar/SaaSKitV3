// app/auth/auth-code-error/page.tsx

import Link from 'next/link'
import { SignupRejection } from './_components/signup-rejection'

export default function AuthCodeError() {
  return (
    <div className='flex min-h-screen items-center justify-center'>
      <div className='text-center'>
        <h1 className='text-2xl font-bold mb-4'>Authentication Error</h1>
        <SignupRejection fallback='Sorry, we could not complete the authentication process.' />
        <Link href='/' className='text-foreground underline decoration-primary/40 underline-offset-4 hover:decoration-primary'>
          Return to home
        </Link>
      </div>
    </div>
  )
}
