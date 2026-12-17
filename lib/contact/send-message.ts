// lib/contact/send-message.ts

import { Resend } from 'resend'
import { getCompanyDetails } from '@/lib/company'
import { CONTACT_TOPICS, type ContactInput } from '@/lib/orpc/schemas/contact'

/**
 * Emails a contact-form message to the inbox for its topic.
 *
 * The visitor's address is only the reply-to: the message is sent from our
 * own RESEND_FROM to our own inbox, so a visitor can never make us mail an
 * arbitrary address. Resolves once Resend accepts the message, which is not
 * proof that it reached the inbox. Throws a generic error on any failure so
 * provider details never reach the caller.
 */
export async function sendContactMessage(input: ContactInput): Promise<void> {
  const company = getCompanyDetails()
  const recipient = {
    general: company.contactEmail,
    privacy: company.privacyEmail,
    terms: company.termsEmail,
  }[input.topic]

  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
    throw new Error('Contact delivery is not configured')
  }

  const resend = new Resend(process.env.RESEND_API_KEY)
  const { data, error } = await resend.emails.send(
    {
      from: process.env.RESEND_FROM,
      to: recipient,
      replyTo: input.email,
      subject: `${company.tradingName}: ${CONTACT_TOPICS[input.topic]}`,
      text: `Topic: ${CONTACT_TOPICS[input.topic]}\nName: ${input.name || 'Not provided'}\nReply email: ${input.email}\n\n${input.message}`,
    },
    // Resend drops a repeat send with the same key, so a retried submission
    // (same submissionId) can't produce a duplicate email.
    { idempotencyKey: `contact/${input.submissionId}` }
  )

  if (error || !data?.id) {
    throw new Error('Contact delivery failed')
  }
}
