// lib/orpc/routers/contact.ts

import { ORPCError } from '../server'
import { publicProcedure } from '../procedures'
import { contactInputSchema, contactOutputSchema } from '../schemas/contact'
import { consumeContactRateLimit } from '@/lib/contact/rate-limit'
import { sendContactMessage } from '@/lib/contact/send-message'

/**
 * True when the request's Origin header names the same host it was sent to.
 * Browsers always send Origin on a cross-site POST, so this rejects forms
 * posted from other sites; a missing or unparsable Origin is rejected too.
 */
function isSameOrigin(request: { origin: string | null; host: string }): boolean {
  if (!request.origin || !request.host) return false
  try {
    return new URL(request.origin).host === request.host
  } catch {
    return false
  }
}

export const contactRouter = {
  /**
   * Emails a public contact-form message to the inbox for its topic.
   * Nothing is stored except short-lived, hashed rate-limit counters.
   */
  submit: publicProcedure
    .input(contactInputSchema)
    .output(contactOutputSchema)
    .route({
      method: 'POST',
      path: '/contact/submit',
      summary: 'Submit the contact form',
      description: 'Sends a support, privacy, or terms-and-billing message to the matching company inbox',
    })
    .handler(async ({ input, context }) => {
      if (!context.request || !isSameOrigin(context.request)) {
        throw new ORPCError('FORBIDDEN', { message: 'Submit the form from our website.' })
      }

      // Honeypot filled: pretend success so the bot learns nothing.
      if (input.website) {
        return { accepted: true as const }
      }

      const secret = process.env.CONTACT_RATE_LIMIT_SECRET || process.env.CRON_SECRET
      if (!secret || !process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
        throw new ORPCError('SERVICE_UNAVAILABLE', {
          message: 'The contact form is temporarily unavailable. Please email us directly.',
        })
      }

      await consumeContactRateLimit(context.db, context.request.ip, input.email, secret)

      try {
        await sendContactMessage(input)
      } catch (error) {
        console.error('[contact] Delivery failed:', error instanceof Error ? error.message : 'unknown error')
        throw new ORPCError('SERVICE_UNAVAILABLE', {
          message: 'Your message could not be sent. Please try again or email us directly.',
        })
      }

      return { accepted: true as const }
    }),
}
