// app/(marketing)/_components/landing/landing-hero.tsx

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { Button } from '@/components/ui/button'
import { APP_DESCRIPTION, APP_DESCRIPTION_LONG, APP_SLOGAN, PLAN_IDS, PURCHASABLE_PLANS, ROLES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Accent, Annotation, Ruler, RISE_CLASS, riseDelay, SheetGrid } from '@/app/(marketing)/_components/drafting/drafting'
import { TenantModel } from './tenant-model/tenant-model'

/** Word in APP_DESCRIPTION set in the italic serif. Renders plainly if the copy changes. */
const ACCENT_WORD = 'weekend'

function HeroTitle({ text }: { text: string }) {
  const index = text.toLowerCase().indexOf(ACCENT_WORD)
  if (index === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, index)}
      <Accent>{text.slice(index, index + ACCENT_WORD.length)}</Accent>
      {text.slice(index + ACCENT_WORD.length)}
    </>
  )
}

// The title block: facts about the kit, derived from config so they can't drift.
const SPECIFICATIONS = [
  { label: 'Roles', value: String(Object.keys(ROLES).length), note: 'Owner · Admin · Member' },
  {
    label: 'Paid plans',
    value: String(PURCHASABLE_PLANS.filter((plan) => plan.id !== PLAN_IDS.free).length),
    note: 'Stripe checkout + webhooks',
  },
  { label: 'Auth', value: 'Supabase', note: 'Magic link + Google' },
  { label: 'API', value: 'oRPC', note: 'Typed end to end' },
]

export function LandingHero({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <section className='relative isolate overflow-hidden pt-28 md:pt-36'>
      <SheetGrid />

      <div className={cn('mx-auto px-4 sm:px-6 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}>
        <div aria-hidden='true' className='flex items-end justify-between gap-4'>
          <Annotation>
            <span className='text-foreground'>A-101</span> · Multi-tenant SaaS
          </Annotation>
          <Annotation className='hidden sm:inline'>Scale 1:1 · Rev 3</Annotation>
        </div>
        <Ruler className='mt-3' />

        <div className='grid items-center gap-8 py-12 lg:grid-cols-12 lg:gap-6 lg:py-14'>
          <div className='flex flex-col items-start gap-7 lg:col-span-6 xl:col-span-5'>
            <Annotation className={RISE_CLASS}>{APP_SLOGAN}</Annotation>
            <h1
              className={cn(
                'text-5xl leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-6xl xl:text-[5.25rem]',
                RISE_CLASS
              )}
              style={riseDelay(80)}
            >
              <HeroTitle text={APP_DESCRIPTION} />
            </h1>
            <p
              className={cn('text-muted-foreground max-w-lg text-base leading-relaxed md:text-lg', RISE_CLASS)}
              style={riseDelay(160)}
            >
              {APP_DESCRIPTION_LONG}
            </p>
            <div className={cn('flex flex-wrap gap-3', RISE_CLASS)} style={riseDelay(240)}>
              <Button asChild size='lg' className='h-11 min-h-[44px] px-6 font-semibold'>
                <Link href={isAuthenticated ? '/dashboard' : '/get-started'}>
                  {isAuthenticated ? 'Dashboard' : 'Get Started'}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size='lg' variant='outline' className='h-11 min-h-[44px] px-6 font-semibold'>
                <Link href='#pricing'>View pricing</Link>
              </Button>
            </div>
          </div>

          <TenantModel
            className={cn('aspect-square w-full sm:aspect-[4/3] lg:col-span-6 xl:col-span-7', RISE_CLASS)}
          />
        </div>

        {/* Drawing title block. Opaque, like a printed title block: it covers the sheet grid rather than frosting it. */}
        <dl className='bg-background grid grid-cols-2 border-t border-l md:grid-cols-4'>
          {SPECIFICATIONS.map((spec) => (
            <div key={spec.label} className='flex flex-col gap-1 border-r border-b px-4 py-4 md:px-5'>
              <dt>
                <Annotation>{spec.label}</Annotation>
              </dt>
              <dd className='text-2xl font-semibold tracking-tight md:text-3xl'>{spec.value}</dd>
              <dd className='text-muted-foreground text-xs'>{spec.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
