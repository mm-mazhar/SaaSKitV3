// app/(marketing)/_components/landing/pricing-section.tsx

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import PricingComponent from '@/components/PricingComponent'
import { PRICE_HEADING, type PlanId } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { SheetHeader } from '@/app/(marketing)/_components/drafting/drafting'

interface PricingSectionProps {
  currentPlanId: PlanId
  isAuthenticated: boolean
  proExhausted: boolean
}

export function PricingSection({ currentPlanId, isAuthenticated, proExhausted }: PricingSectionProps) {
  return (
    <section id='pricing' className='scroll-mt-24 py-24 md:py-32'>
      <div className={cn('mx-auto px-4 sm:px-6 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}>
        <SheetHeader sheet='A-106' label='Schedule of rates' title={PRICE_HEADING} />
      </div>
      <div className='mt-14'>
        <PricingComponent
          currentPlanId={currentPlanId}
          isAuthenticated={isAuthenticated}
          mode='marketing'
          proExhausted={proExhausted}
        />
      </div>
    </section>
  )
}
