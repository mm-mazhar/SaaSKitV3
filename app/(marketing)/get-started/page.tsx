// app/(marketing)/get-started/page.tsx

import { EmailAuthForm } from '@/app/(marketing)/_components/auth/EmailAuthForm'
import { GoogleAuthButton } from '@/app/(marketing)/_components/auth/GoogleAuthButton'
import { Annotation, Ruler, SheetGrid, TitleBlock } from '@/app/(marketing)/_components/drafting/drafting'
import SiteLogo from '@/app/(marketing)/_components/Sitelogo'
import { getCachedUser } from '@/app/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const {
    data: { user },
  } = await getCachedUser()

  if (user) {
    redirect(next ?? '/dashboard')
  }

  return (
    <div className='relative isolate flex min-h-screen items-center justify-center px-4 pt-28 pb-16'>
      <SheetGrid />
      <div className='w-full max-w-md'>
        <div aria-hidden='true' className='flex items-end justify-between gap-4'>
          <Annotation>
            <span className='text-foreground'>A-501</span> · Access
          </Annotation>
          <Annotation>Rev 3</Annotation>
        </div>
        <Ruler className='mt-3' />

        <div className='bg-card mt-4 space-y-8 rounded-lg border p-8 shadow-[0_30px_60px_-30px_color-mix(in_oklab,var(--foreground)_30%,transparent)]'>
          <div className='space-y-6 text-center'>
            <div className='flex justify-center'>
              <SiteLogo />
            </div>
            <h1 className='text-4xl font-semibold tracking-[-0.03em]'>Welcome</h1>
            <p className='text-muted-foreground mt-2'>Sign in to your account</p>
          </div>

          <div className='space-y-4'>
            <GoogleAuthButton next={next} />

            <div className='relative'>
              <div className='absolute inset-0 flex items-center'>
                <span className='w-full border-t' />
              </div>
              <div className='relative flex justify-center text-xs uppercase'>
                {/* Sits on the card, so it must match the card surface to mask the rule. */}
                <span className='bg-card font-annotation text-muted-foreground px-2 tracking-[0.14em]'>
                  Or continue with email
                </span>
              </div>
            </div>

            <EmailAuthForm next={next} />
          </div>

          <p className='text-muted-foreground text-center text-xs'>
            By signing up, you agree to our
            <Link href='/terms' className='hover:text-foreground ml-1 underline'>
              Terms & Conditions
            </Link>
            ,
            <Link href='/privacy-policy' className='hover:text-foreground ml-1 underline'>
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <TitleBlock
          decorative
          className='mt-4'
          items={[
            ['Methods', 'Google · Magic link'],
            ['Provider', 'Supabase Auth'],
          ]}
        />
      </div>
    </div>
  )
}
