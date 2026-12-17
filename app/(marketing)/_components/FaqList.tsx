// app/(marketing)/_components/FaqList.tsx

'use client'

import { cn } from '@/lib/utils'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'

// Move interfaces and data here
interface FaqItem {
  id: string
  question: string
  answer: string
  category: 'general' | 'billing' | 'teams' | 'security'
}

const faqItems: FaqItem[] = [
  {
    id: '1',
    question: 'What is this SaaS kit, exactly?',
    answer:
      'A production-ready Next.js starter for multi-tenant SaaS products: organizations, workspaces, role-based access control, Stripe billing, and a type-safe API layer, already wired together so you can focus on your actual product.',
    category: 'general',
  },
  {
    id: '2',
    question: 'Do I need to be an expert to get started?',
    answer:
      'No. If you are comfortable with Next.js, Prisma, and Tailwind, you can be productive within a day. The multi-tenancy and billing plumbing is done for you.',
    category: 'general',
  },
  {
    id: '3',
    question: 'What is a "workspace" versus an "organization"?',
    answer:
      'An organization is your account/tenant boundary — the thing a user signs up into. A workspace lives inside an organization and is where the actual work happens; an organization can have multiple workspaces, scoped by its pricing plan.',
    category: 'general',
  },
  {
    id: '4',
    question: 'How does role-based access control work?',
    answer:
      'Every organization member has a role — Owner, Admin, or Member. Owners and Admins can also grant or restrict access to specific workspaces per member, so a teammate only sees the workspaces they were given.',
    category: 'teams',
  },
  {
    id: '5',
    question: 'Can I control which workspaces a teammate can see?',
    answer:
      'Yes. When you invite someone, you choose which workspaces to grant them. Owners can adjust any member’s access later; admins can adjust access for members they manage.',
    category: 'teams',
  },
  {
    id: '6',
    question: 'How are workspace limits enforced across plans?',
    answer:
      'Each pricing plan defines a maximum number of workspaces per organization. The limit is enforced centrally, so upgrading a plan is the only thing you need to change to raise it.',
    category: 'billing',
  },
  {
    id: '7',
    question: 'Is billing handled for me?',
    answer:
      'Yes. Stripe Checkout, subscriptions, and webhooks are already integrated. Plans map to credits and workspace limits automatically, so you don’t have to hand-wire billing state.',
    category: 'billing',
  },
  {
    id: '8',
    question: 'What happens if I downgrade my plan?',
    answer:
      'Your workspace limit updates to match the new plan. Existing workspaces beyond the new limit remain accessible, but creating new ones is blocked until you’re back under the limit.',
    category: 'billing',
  },
  {
    id: '9',
    question: 'How is authentication handled?',
    answer:
      'Auth runs on Supabase, with server-side guards that enforce organization membership and role requirements on every protected API call — not just in the UI.',
    category: 'security',
  },
  {
    id: '10',
    question: 'Is the API type-safe end to end?',
    answer:
      'Yes. The API layer is built with oRPC, so request and response types are shared between the server and the client automatically — no manually kept-in-sync API contracts.',
    category: 'security',
  },
  {
    id: '11',
    question: 'Can I customize the pricing plans and limits?',
    answer:
      'Yes. Pricing plans, credit amounts, and workspace limits per plan all live in one constants file, so changing them doesn’t require touching business logic.',
    category: 'billing',
  },
  {
    id: '12',
    question: 'What database and ORM does this use?',
    answer:
      'PostgreSQL via Prisma, with hand-reviewed migrations rather than auto-generated ones for anything touching production data — including renames and access-control changes.',
    category: 'general',
  },
]

const categories = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'teams', label: 'Teams & Access' },
  { id: 'billing', label: 'Billing' },
  { id: 'security', label: 'Security' },
]

const CATEGORY_LABEL: Record<FaqItem['category'], string> = {
  general: 'General',
  teams: 'Teams & Access',
  billing: 'Billing',
  security: 'Security',
}

/**
 * FAQs as an architect's RFI log (Request for Information): numbered entries with a
 * category, a question and a response. Standard accordion pattern: the heading wraps
 * the button, which exposes aria-expanded / aria-controls.
 */
export function FaqList() {
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filteredFaqs =
    activeCategory === 'all'
      ? faqItems
      : faqItems.filter((item) => item.category === activeCategory)

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id)
  }

  return (
    <MotionConfig reducedMotion='user'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <span className='font-annotation text-muted-foreground text-[11px] tracking-[0.18em] uppercase'>
          Filter by discipline
        </span>
        <div className='flex flex-wrap gap-2'>
          {categories.map((category) => {
            const isActive = activeCategory === category.id
            return (
              <button
                key={category.id}
                type='button'
                aria-pressed={isActive}
                onClick={() => setActiveCategory(category.id)}
                className={cn(
                  'font-annotation min-h-[44px] rounded-sm border px-3 text-[11px] tracking-[0.14em] uppercase transition-colors',
                  isActive
                    ? 'bg-foreground text-background border-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:border-foreground/40'
                )}
              >
                {category.label}
              </button>
            )
          })}
        </div>
      </div>

      <ol className='mt-8 border-b'>
        <AnimatePresence initial={false}>
          {filteredFaqs.map((faq) => {
            const isOpen = expandedId === faq.id
            const panelId = `rfi-panel-${faq.id}`
            const buttonId = `rfi-button-${faq.id}`
            const number = `RFI-${faq.id.padStart(3, '0')}`
            return (
              <motion.li
                key={faq.id}
                layout='position'
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={cn('border-t transition-colors', isOpen && 'bg-muted/40')}
              >
                <h2>
                  <button
                    id={buttonId}
                    type='button'
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleExpand(faq.id)}
                    className='group grid w-full grid-cols-[auto_1fr_auto] items-start gap-x-4 gap-y-1 px-2 py-6 text-left md:grid-cols-[7rem_9rem_1fr_auto] md:px-4'
                  >
                    <span className='font-annotation text-muted-foreground group-hover:text-foreground pt-1 text-xs transition-colors'>
                      {number}
                    </span>
                    <span className='font-annotation text-muted-foreground hidden pt-1 text-[11px] tracking-[0.14em] uppercase md:block'>
                      {CATEGORY_LABEL[faq.category]}
                    </span>
                    <span className='text-foreground text-lg font-medium tracking-tight'>{faq.question}</span>
                    {isOpen ? (
                      <MinusIcon aria-hidden='true' className='text-foreground mt-1 size-5 stroke-[1.5]' />
                    ) : (
                      <PlusIcon aria-hidden='true' className='text-muted-foreground group-hover:text-foreground mt-1 size-5 stroke-[1.5]' />
                    )}
                  </button>
                </h2>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role='region'
                      aria-labelledby={buttonId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className='overflow-hidden'
                    >
                      <div className='grid gap-2 px-2 pb-7 md:grid-cols-[7rem_9rem_1fr_auto] md:gap-x-4 md:px-4'>
                        <span className='font-annotation text-foreground text-[11px] tracking-[0.14em] uppercase md:col-start-2'>
                          Response
                        </span>
                        <p className='text-muted-foreground max-w-2xl leading-relaxed'>{faq.answer}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
    </MotionConfig>
  )
}
