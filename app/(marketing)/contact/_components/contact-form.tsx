// app/(marketing)/contact/_components/contact-form.tsx

'use client'

import { Annotation } from '@/app/(marketing)/_components/drafting/drafting'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useORPCMutation } from '@/hooks/use-orpc-mutation'
import { orpc } from '@/lib/orpc/client'
import {
  CONTACT_TOPICS,
  contactInputSchema,
  type ContactInput,
  type ContactOutput,
  type ContactTopic,
} from '@/lib/orpc/schemas/contact'
import { cn } from '@/lib/utils'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { ORPCError } from '@orpc/client'
import Link from 'next/link'
import { useId, useRef, useState } from 'react'

type FieldName = 'topic' | 'name' | 'email' | 'message'
type FieldErrors = Partial<Record<FieldName, string>>
type FormValues = Omit<ContactInput, 'submissionId'>

const FIELD_ORDER: FieldName[] = ['topic', 'name', 'email', 'message']

const EMPTY_VALUES: FormValues = { topic: 'general', name: '', email: '', message: '', website: '' }

// Validated here without submissionId, which is attached only once the fields pass.
const formSchema = contactInputSchema.omit({ submissionId: true })

// Server errors whose messages are written for visitors; anything else gets a generic message.
const VISITOR_FACING_CODES = new Set(['FORBIDDEN', 'TOO_MANY_REQUESTS', 'SERVICE_UNAVAILABLE'])
// BAD_REQUEST is mostly schema validation (generic text), except the bot check's own messages.
const VISITOR_FACING_MESSAGES = new Set([
  'Please complete the verification and try again.',
  'Verification failed. Please try again.',
])
const GENERIC_ERROR = 'Your message could not be sent. Please try again or email us directly.'

// Matches Input's height and adds the focus ring the native controls lack.
const FIELD_CLASS = 'h-11 min-h-[44px] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]'
const NATIVE_FIELD_CLASS = cn(
  'border-input dark:bg-input/30 w-full min-w-0 rounded-md border bg-transparent px-3 text-base shadow-xs transition-[color,box-shadow] outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
  'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
  FIELD_CLASS
)

function errorMessage(error: unknown): string {
  if (
    error instanceof ORPCError &&
    (VISITOR_FACING_CODES.has(error.code) || VISITOR_FACING_MESSAGES.has(error.message))
  ) {
    return error.message
  }
  return GENERIC_ERROR
}

/**
 * Public contact form; delivers the message by email through the contact.submit procedure.
 *
 * `captchaSiteKey` is passed only when the server has both Turnstile keys for
 * the contact widget (see isContactCaptchaEnabled), so the form never demands
 * a token the server wouldn't check.
 */
export function ContactForm({ captchaSiteKey }: { captchaSiteKey?: string }) {
  const id = useId()
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES)
  const [errors, setErrors] = useState<FieldErrors>({})
  const fieldRefs = useRef<Partial<Record<FieldName, HTMLElement | null>>>({})
  // Reused while the visitor retries the same payload, so Resend's idempotency
  // key suppresses a duplicate email if an earlier attempt actually went out.
  const submission = useRef<{ id: string; payload: string } | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined)

  const { mutate, isPending, isSuccess, error, reset } = useORPCMutation<ContactOutput, Error, ContactInput, unknown>(
    () =>
      orpc.contact.submit.mutationOptions({
        // Retrying a rate-limit or origin rejection can't succeed and would
        // burn another rate-limit slot; the visitor can resubmit instead. A
        // retry would also resend the spent Turnstile token, which Cloudflare
        // rejects as a duplicate, hiding the real error behind "Verification failed".
        retry: false,
        onSettled: () => {
          // Turnstile tokens are single-use: get a fresh one after every attempt.
          if (captchaSiteKey) {
            turnstileRef.current?.reset()
            setCaptchaToken(null)
          }
        },
        onSuccess: () => {
          submission.current = null
          setValues(EMPTY_VALUES)
        },
      })
  )

  const fieldId = (name: FieldName) => `${id}-${name}`
  const errorId = (name: FieldName) => `${id}-${name}-error`

  function update<K extends keyof FormValues>(name: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [name]: value }))
    if (name in errors) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending || (captchaSiteKey && !captchaToken)) return

    const parsed = formSchema.safeParse(values)
    if (!parsed.success) {
      const next: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as FieldName
        if (FIELD_ORDER.includes(field) && !next[field]) next[field] = issue.message
      }
      setErrors(next)
      const firstInvalid = FIELD_ORDER.find((field) => next[field])
      if (firstInvalid) fieldRefs.current[firstInvalid]?.focus()
      return
    }

    setErrors({})
    const payload = JSON.stringify(parsed.data)
    if (submission.current?.payload !== payload) {
      submission.current = { id: crypto.randomUUID(), payload }
    }
    // The token is not part of `payload`: a fresh token on a retry of the same
    // message must keep the same submissionId.
    mutate({ ...parsed.data, submissionId: submission.current.id, captchaToken: captchaToken ?? undefined })
  }

  function startOver() {
    reset()
    setErrors({})
  }

  if (isSuccess) {
    return (
      <div role='status' className='bg-card flex flex-col items-start gap-4 rounded-sm border p-6 md:p-8'>
        <Annotation>Message received</Annotation>
        <p className='text-xl font-semibold tracking-tight'>Thanks, your message is on its way.</p>
        <p className='text-muted-foreground text-sm leading-relaxed'>
          We reply to the email address you gave us, usually within 24 hours.
        </p>
        <Button type='button' variant='outline' onClick={startOver} className='h-11 min-h-[44px] px-6'>
          Send another message
        </Button>
      </div>
    )
  }

  const describedBy = (name: FieldName, hintId?: string) =>
    [hintId, errors[name] ? errorId(name) : null].filter(Boolean).join(' ') || undefined

  const fieldError = (name: FieldName) =>
    errors[name] ? (
      <p id={errorId(name)} role='alert' className='text-destructive text-sm'>
        {errors[name]}
      </p>
    ) : null

  return (
    // method='post' so a submit before hydration can't put the message and
    // email into the URL, server logs, and browser history as a GET query.
    <form
      method='post'
      noValidate
      aria-busy={isPending}
      onSubmit={handleSubmit}
      className='bg-card relative flex flex-col gap-6 rounded-sm border p-6 md:p-8'
    >
      <div className='grid gap-6 md:grid-cols-2'>
        <div className='flex flex-col gap-2 md:col-span-2'>
          <Label htmlFor={fieldId('topic')}>Topic</Label>
          <select
            id={fieldId('topic')}
            ref={(el) => {
              fieldRefs.current.topic = el
            }}
            name='topic'
            value={values.topic}
            onChange={(e) => update('topic', e.target.value as ContactTopic)}
            aria-invalid={errors.topic ? true : undefined}
            aria-describedby={describedBy('topic')}
            // The open list is drawn by the OS, so it follows color-scheme, not the
            // field's own colors. Pin both to the theme so options stay readable in dark mode.
            className={cn(
              NATIVE_FIELD_CLASS,
              'scheme-light dark:scheme-dark [&_option]:bg-popover [&_option]:text-popover-foreground'
            )}
          >
            {(Object.entries(CONTACT_TOPICS) as [ContactTopic, string][]).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {fieldError('topic')}
        </div>

        <div className='flex flex-col gap-2'>
          <Label htmlFor={fieldId('name')}>
            Name <span className='text-muted-foreground font-normal'>(optional)</span>
          </Label>
          <Input
            id={fieldId('name')}
            ref={(el) => {
              fieldRefs.current.name = el
            }}
            name='name'
            autoComplete='name'
            maxLength={100}
            value={values.name}
            onChange={(e) => update('name', e.target.value)}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy('name')}
            className={FIELD_CLASS}
          />
          {fieldError('name')}
        </div>

        <div className='flex flex-col gap-2'>
          <Label htmlFor={fieldId('email')}>Email</Label>
          <Input
            id={fieldId('email')}
            ref={(el) => {
              fieldRefs.current.email = el
            }}
            name='email'
            type='email'
            inputMode='email'
            autoComplete='email'
            spellCheck={false}
            required
            maxLength={254}
            value={values.email}
            onChange={(e) => update('email', e.target.value)}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy('email')}
            className={FIELD_CLASS}
          />
          {fieldError('email')}
        </div>

        <div className='flex flex-col gap-2 md:col-span-2'>
          <Label htmlFor={fieldId('message')}>Message</Label>
          <textarea
            id={fieldId('message')}
            ref={(el) => {
              fieldRefs.current.message = el
            }}
            name='message'
            required
            rows={6}
            maxLength={5000}
            value={values.message}
            onChange={(e) => update('message', e.target.value)}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={describedBy('message', `${id}-message-hint`)}
            className={cn(NATIVE_FIELD_CLASS, 'h-auto min-h-36 py-2 leading-relaxed')}
          />
          <p id={`${id}-message-hint`} className='text-muted-foreground text-xs'>
            10 to 5,000 characters.
          </p>
          {fieldError('message')}
        </div>
      </div>

      {/* Honeypot: off-screen and skipped by keyboard and screen readers, so only bots fill it. */}
      <div aria-hidden='true' className='absolute -left-[10000px] h-px w-px overflow-hidden'>
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          name='website'
          type='text'
          tabIndex={-1}
          autoComplete='off'
          value={values.website}
          onChange={(e) => update('website', e.target.value)}
        />
      </div>

      <p className='text-muted-foreground text-sm leading-relaxed'>
        We use these details only to reply to you. See our{' '}
        <Link href='/privacy-policy' className='text-foreground underline underline-offset-4'>
          privacy policy
        </Link>
        . Please don&apos;t include passwords or payment card details.
      </p>

      {error ? (
        <p role='alert' className='text-destructive text-sm'>
          {errorMessage(error)}
        </p>
      ) : null}

      {captchaSiteKey ? (
        <Turnstile
          ref={turnstileRef}
          siteKey={captchaSiteKey}
          onSuccess={setCaptchaToken}
          onExpire={() => setCaptchaToken(null)}
          onError={() => setCaptchaToken(null)}
          options={{ theme: 'auto' }}
        />
      ) : null}

      <div>
        <Button
          type='submit'
          disabled={isPending || (Boolean(captchaSiteKey) && !captchaToken)}
          className='h-11 min-h-[44px] px-6 font-semibold'>
          {isPending ? 'Sending…' : 'Send message'}
        </Button>
      </div>
    </form>
  )
}
