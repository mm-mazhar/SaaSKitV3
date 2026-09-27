// app/(marketing)/_components/landing/specification.tsx

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { cn } from '@/lib/utils'
import { Building2, CreditCard, Layers, Lock, ShieldCheck, Zap, type LucideIcon } from 'lucide-react'
import { Accent, Annotation, SheetHeader } from '@/app/(marketing)/_components/drafting/drafting'

type Spec = {
  icon: LucideIcon
  title: string
  body: string
  /** Materials list: the concrete pieces that ship for this item. */
  parts: string[]
}

const SPECS: Spec[] = [
  {
    icon: Building2,
    title: 'Multi-tenant by default',
    body: "Every user belongs to one or more organizations, and every organization can spin up workspaces scoped to its pricing plan. It's the multi-tenant foundation most teams spend weeks building — here from the first commit.",
    parts: ['Organizations', 'Workspaces', 'Plan-based limits'],
  },
  {
    icon: ShieldCheck,
    title: 'Role-based access control',
    body: 'Owner, Admin, and Member roles out of the box — plus per-workspace access grants, so an admin can hand a teammate exactly the workspaces they need and nothing else.',
    parts: ['3 roles', 'Workspace grants'],
  },
  {
    icon: CreditCard,
    title: 'Stripe billing built in',
    body: 'Plans, credits, and subscription webhooks are already connected end to end.',
    parts: ['Checkout', 'Webhooks', 'Credits'],
  },
  {
    icon: Zap,
    title: 'Type-safe API layer',
    body: 'An oRPC router shares types between server and client, so the API and the UI never drift.',
    parts: ['oRPC', 'OpenAPI docs'],
  },
  {
    icon: Lock,
    title: 'Auth, guards, and invitations',
    body: 'Supabase auth, org-scoped procedure guards, and an invite flow with email delivery — the boring-but-critical plumbing is done.',
    parts: ['Supabase', 'Guards', 'Email invites'],
  },
  {
    icon: Layers,
    title: 'A modern, boring-in-a-good-way stack',
    body: 'Next.js App Router, Prisma on Postgres, Tailwind, and Supabase — nothing exotic, everything you already know how to deploy.',
    parts: ['Next.js', 'Prisma', 'Tailwind'],
  },
]

/** Features as a specification schedule: numbered rows with hairline rules, not a card grid. */
export function Specification() {
  return (
    <section
      id='features'
      className={cn('mx-auto scroll-mt-24 px-4 py-24 sm:px-6 md:py-32 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}
    >
      <SheetHeader
        sheet='A-103'
        label='Specification'
        title={
          <>
            Everything a real SaaS needs, <Accent>already wired</Accent> together.
          </>
        }
        description='Multi-tenancy, access control, and billing are the parts every team rebuilds from scratch. Here they come standard.'
      />

      <ol className='mt-14 border-b'>
        {SPECS.map((spec, index) => (
          <li
            key={spec.title}
            className='group hover:bg-muted/40 grid gap-4 border-t px-2 py-8 transition-colors md:grid-cols-12 md:gap-6 md:px-4'
          >
            <div className='flex items-center gap-4 md:col-span-4 md:items-start'>
              <span
                aria-hidden='true'
                className='font-annotation text-muted-foreground group-hover:text-foreground pt-1 text-sm transition-colors'
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <spec.icon aria-hidden='true' className='text-primary mt-0.5 size-5 shrink-0 stroke-[1.5]' />
              <h3 className='text-xl font-semibold tracking-tight'>{spec.title}</h3>
            </div>
            <p className='text-muted-foreground leading-relaxed md:col-span-5'>{spec.body}</p>
            <div className='md:col-span-3'>
              <Annotation className='mb-2 block text-[10px]'>Includes</Annotation>
              <ul className='flex flex-wrap gap-1.5'>
                {spec.parts.map((part) => (
                  <li key={part} className='bg-background rounded-sm border px-2 py-0.5 text-xs'>
                    {part}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
