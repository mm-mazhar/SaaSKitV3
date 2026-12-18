// lib/orpc/schemas/contact.ts

import { z } from 'zod'

/** Contact topics and their human-readable labels; each routes to its own inbox. */
export const CONTACT_TOPICS = {
  general: 'General support',
  privacy: 'Privacy request',
  terms: 'Terms and billing',
} as const

export type ContactTopic = keyof typeof CONTACT_TOPICS

export const contactInputSchema = z.object({
  name: z.string().trim().max(100, 'Use 100 characters or fewer.').default(''),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  topic: z.enum(['general', 'privacy', 'terms']),
  message: z
    .string()
    .trim()
    .min(10, 'Please enter at least 10 characters.')
    .max(5000, 'Use 5,000 characters or fewer.'),
  // Honeypot: hidden from people, so any value means a bot filled the form.
  website: z.string().max(200).default(''),
  // Generated once per message on the client and reused across retries, so
  // Resend's idempotency key drops duplicate sends.
  submissionId: z.string().uuid(),
  // Turnstile token; required by the server only when the bot check is on.
  captchaToken: z.string().max(2048).optional(),
})

export const contactOutputSchema = z.object({ accepted: z.literal(true) })

export type ContactInput = z.infer<typeof contactInputSchema>
export type ContactOutput = z.infer<typeof contactOutputSchema>
