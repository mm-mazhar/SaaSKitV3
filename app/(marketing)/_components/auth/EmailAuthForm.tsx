// app/(marketing)/_components/auth/EmailAuthForm.tsx

'use client'

import { validateEmail } from '@/app/actions/auth-check'
import { createClient } from '@/app/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ensurePostHogInitialized } from '@/app/providers'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import Link from 'next/link'
import posthog from 'posthog-js'
import { useSearchParams } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

export function EmailAuthForm({ next }: { next?: string }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)
  const supabase = createClient()
  const searchParams = useSearchParams()
  const nextParam = next ?? searchParams.get('next') ?? '/dashboard'
  const fieldId = useId()
  const messageId = `${fieldId}-message`

  const handleMagicLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)
    setLoading(true)

    const validation = await validateEmail(email)

    if (!validation.valid) {
      setErrorMsg(validation.message || 'Invalid email')
      setLoading(false)
      return
    }

    // Check if nextParam is an invite link and set a backup cookie
    const inviteMatch = nextParam.match(/\/invite\/([a-f0-9]{32,})/)
    if (inviteMatch) {
      // Set a cookie that expires in 1 hour
      document.cookie = `invite_token=${inviteMatch[1]}; path=/; max-age=3600`
    }

    const targetEmail = email.trim()

    const { error } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextParam)}`,
      },
    })
    if (error) {
      setErrorMsg(error.message)
    } else {
      // The user is still anonymous here -- there is no session until they
      // click the link -- so this event lands on their anonymous distinct id
      // and is stitched to the account by identify() once the link is used.
      if (ensurePostHogInitialized()) {
        posthog.capture(ANALYTICS_EVENTS.MAGIC_LINK_SENT, {
          is_invite: Boolean(inviteMatch),
        })
      }
      setInfoMsg('Check your inbox for the magic link')
    }
    setLoading(false)
  }

  return (
    // A real form, so Enter submits and the field is announced within it.
    <form onSubmit={handleMagicLink} noValidate className='space-y-4'>
      <div className='space-y-2 text-left'>
        <Label htmlFor={fieldId}>Email address</Label>
        <Input
          id={fieldId}
          name='email'
          type='email'
          autoComplete='email'
          inputMode='email'
          required
          placeholder='you@company.com'
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={errorMsg ? true : undefined}
          aria-describedby={errorMsg || infoMsg ? messageId : undefined}
          className='min-h-[44px] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]'
        />
      </div>
      <Button type='submit' className='min-h-[44px] w-full' disabled={loading || !email}>
        {loading ? 'Sending…' : 'Send Magic Link'}
      </Button>

      {/* Errors interrupt (alert); the confirmation is announced politely (status). */}
      {errorMsg ? (
        <p id={messageId} role='alert' className='text-destructive mt-6 text-center text-sm'>
          {errorMsg}
        </p>
      ) : null}
      {infoMsg ? (
        <p id={messageId} role='status' className='text-foreground mt-6 text-center text-sm'>
          {infoMsg}
        </p>
      ) : null}

      <p className='mt-3 text-center'>
        <Link href='/' className='hover:text-foreground inline-flex min-h-[44px] items-center px-2 text-xs underline'>
          Back to Home
        </Link>
      </p>
    </form>
  )
}
