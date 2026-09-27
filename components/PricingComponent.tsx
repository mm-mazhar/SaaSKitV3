// components/PricingComponent.tsx

'use client'

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatPrice, PLAN_IDS, PURCHASABLE_PLANS, type PlanId, type PricingPlan } from '@/lib/constants'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export type PricingComponentProps = {
  currentPlanId: PlanId | null
  isAuthenticated?: boolean
  mode?: 'marketing' | 'billing'
  onSubscribeAction?: (formData: FormData) => Promise<void> | void
  onFreeAction?: (formData: FormData) => Promise<void> | void
  proExhausted?: boolean
}

export default function PricingComponent({
  currentPlanId,
  isAuthenticated = false,
  mode = 'billing',
  onSubscribeAction,
  proExhausted,
}: PricingComponentProps) {
  void proExhausted
  const isBillingFreeState =
    mode === 'billing' && (currentPlanId === null || currentPlanId === PLAN_IDS.free)
  // PURCHASABLE_PLANS (not PRICING_PLANS) so a disabled Partner tier
  // (see PARTNER_PLAN_ENABLED in lib/constants.ts) never shows up as
  // something a customer can newly subscribe to, on either surface this
  // component renders (marketing pricing table or the billing page).
  const visiblePlans = PURCHASABLE_PLANS.filter((p) => p.id !== PLAN_IDS.free)

  // Column count tracks how many plans are actually on offer, so pulling
  // Partner out (PARTNER_PLAN_ENABLED off) shrinks the grid to 3 evenly
  // spaced cards instead of leaving a lg:grid-cols-4 track with an empty
  // fourth slot -- see lib/constants.ts for the flag itself.
  const responsiveColsClass =
    visiblePlans.length >= 4
      ? 'md:grid-cols-2 lg:grid-cols-4'
      : visiblePlans.length === 3
        ? 'md:grid-cols-3 lg:grid-cols-3'
        : visiblePlans.length === 2
          ? 'md:grid-cols-2 lg:grid-cols-2'
          : 'md:grid-cols-1 lg:grid-cols-1'

  const gridColsClass =
    mode === 'marketing'
      ? `grid grid-cols-1 ${responsiveColsClass} gap-2 justify-items-center justify-center`
      : `grid grid-cols-1 ${responsiveColsClass} gap-2 justify-items-stretch`

  const headerPaddingClass =
    mode === 'billing' ? 'p-2' : isBillingFreeState ? 'p-6' : 'p-4'
  
  const contentPaddingXClass =
    mode === 'billing' ? 'px-2' : isBillingFreeState ? 'px-6' : 'px-4'
  
  const footerPaddingClass = 
    mode === 'billing' ? 'p-2 pt-0' : 'p-4 pt-0'

  const priceTextSizeClass =
    mode === 'billing'
      ? 'text-2xl'
      : isBillingFreeState
      ? 'text-6xl'
      : 'text-5xl'
  
  const listTextSizeClass = mode === 'billing' ? 'text-xs' : 'text-sm'

  const renderButton = (plan: PricingPlan) => {
    // Marketing buttons meet the 44px touch-target guideline; billing keeps its dense sizing.
    const btnClass = mode === 'billing' ? 'w-full h-8 text-xs' : 'w-full min-h-[44px]'
    
    const isCurrent = currentPlanId === plan.id

    if (mode === 'marketing') {
      if (!isAuthenticated) {
        return (
          <Button className={btnClass} asChild>
            <Link href='/get-started?next=/dashboard/billing'>Subscribe</Link>
          </Button>
        )
      }

      if (isCurrent) {
        return (
          <Button className={btnClass} asChild>
            <Link href='/dashboard/billing'>Current Plan</Link>
          </Button>
        )
      }

      if (currentPlanId === null || currentPlanId === PLAN_IDS.free) {
        const label = plan.id === PLAN_IDS.PLAN_A ? 'Purchase, go to Billing' : 'Upgrade, go to Billing'
        return (
          <Button className={btnClass} asChild>
            <Link href='/dashboard/billing'>{label}</Link>
          </Button>
        )
      }

      return (
        <Button className={btnClass} asChild>
          <Link href='/dashboard/billing'>Upgrade, go to Billing</Link>
        </Button>
      )
    }

    if (onSubscribeAction) {
      const isOneTimeBasic = plan.id === PLAN_IDS.PLAN_A
      if (isCurrent) {
        return (
          <Button className={btnClass} asChild>
            <Link href='/dashboard'>Go to Dashboard</Link>
          </Button>
        )
      }
      const label = isOneTimeBasic
        ? `Purchase (${plan.credits} Credits)`
        : currentPlanId
          ? 'Upgrade'
          : 'Subscribe'
      return (
        <form action={onSubscribeAction} className='w-full'>
          <input type='hidden' name='planId' value={plan.id} />
          <Button className={btnClass} disabled={false}>
            {label}
          </Button>
        </form>
      )
    }

    return (
      <Button className={btnClass} asChild disabled={isCurrent}>
        <Link href='/get-started'>
          {isCurrent ? 'Current Plan' : 'Subscribe'}
        </Link>
      </Button>
    )
  }

  return (
    <div
      className={cn(
        mode === 'marketing' ? `mx-auto ${MARKETING_SURFACE_MAX_WIDTH}` : 'w-full',
        gridColsClass
      )}
    >
      {visiblePlans.map((plan) => (
        <Card
          key={plan.id}
          className={cn(
            'flex flex-col relative overflow-hidden',
            mode === 'marketing'
              ? 'w-full max-w-sm mx-2 h-full min-h-[400px] md:min-h-[410px] lg:min-h-[420px]'
              : 'w-full h-fit min-h-[360px] md:min-h-[370px]',
            // Featured tier: a still primary edge (a border, so the green's text contrast doesn't apply).
            mode === 'marketing' && plan.id === PLAN_IDS.PLAN_B && 'border-primary'
          )}
        >
          <CardHeader className={headerPaddingClass}>
            <div className='flex items-center justify-between gap-2'>
              <CardTitle className={cn('min-w-0 break-words', mode === 'billing' && 'text-base')}>
                {mode === 'marketing' ? (
                  // A real heading on the marketing table so each plan appears in the page outline
                  // (under the section's h2). Inherits font and tracking so it looks exactly like the
                  // card title, overriding the global display-font rule for h1–h4.
                  <h3 className='[font-family:inherit] [letter-spacing:inherit]'>{plan.title}</h3>
                ) : (
                  plan.title
                )}
              </CardTitle>
              {(() => {
                const showPro =
                  plan.id === PLAN_IDS.PLAN_D &&
                  currentPlanId === PLAN_IDS.PLAN_D &&
                  (mode === 'marketing' || mode === 'billing')
                if (showPro) {
                  return (
                    <span className='shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-foreground border border-primary/40'>
                      Subscribed
                    </span>
                  )
                }
                return null
              })()}
            </div>
            <CardDescription className={mode === 'billing' ? 'text-xs' : ''}>{plan.description}</CardDescription>
          </CardHeader>
          <CardContent
            // Added conditional flex-grow below for marketing mode
            className={`${mode === 'marketing' ? 'flex-grow' : ''} ${mode === 'billing' ? 'space-y-1' : 'space-y-4'} ${contentPaddingXClass}`}
          >
            <div
              className={`relative flex items-baseline ${priceTextSizeClass} font-extrabold`}
            >
              {formatPrice(plan.price)}
              <span className='ml-1 text-xl text-muted-foreground text-[13px]'>
                {plan.priceSuffix}
              </span>
            </div>
            <ul className={`space-y-1 ${listTextSizeClass}`}>
              {plan.features.map((f, i) => (
                <li key={i} className='flex items-center gap-2'>
                  <span>•</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter className={footerPaddingClass}>{renderButton(plan)}</CardFooter>
          {mode === 'marketing' && plan.id === PLAN_IDS.PLAN_B ? (
            <span className='pointer-events-none absolute top-3 -right-8 z-10 rotate-45 bg-primary text-primary-foreground text-xs font-semibold px-10 py-1 shadow-sm'>
            {/* Keep the below commented off lines */}
            {/* <span className='absolute top-0 right-0 bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-bl-md shadow-sm'> */}
              Popular
            </span>
          ) : null}
        </Card>
      ))}
    </div>
  )
}
