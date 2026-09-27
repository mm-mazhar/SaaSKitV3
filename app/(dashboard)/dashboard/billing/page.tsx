// app/(dashboard)/dashboard/billing/page.tsx

import { DashboardPageHeader } from '@/app/(dashboard)/_components/page-header'
import { stripe } from '@/app/lib/stripe'
import { getCachedUser } from '@/app/lib/supabase/server'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { requireOrgRole } from '@/lib/auth/guards'
import {
  formatPrice,
  PLAN_IDS,
  PRICING_PLANS,
  PURCHASABLE_PLANS,
  resolveEffectivePlanId,
  SUBSCRIPTION_RENEWAL_CREDIT_THRESHOLD,
  type PlanId,
  type PricingPlan,
} from '@/lib/constants'
import { getRPCCaller } from '@/lib/orpc/rsc-client'
import { Check } from 'lucide-react'
import { unstable_noStore as noStore } from 'next/cache'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import * as React from 'react'
import { RenewSubscriptionButton } from '../../_components/RenewSubscriptionButton'
import { StripePortalButton } from '../../_components/StripePortalButton'
import { UpgradeSubscriptionButton } from '../../_components/UpgradeSubscriptionButton'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'long', year: 'numeric' }

function formatUnixDate(seconds: number) {
  return new Date(seconds * 1000).toLocaleDateString('en-GB', DATE_FORMAT)
}

/** Small status tag. The accent sits on the fill and border; the text stays foreground (Accent-Is-Not-Text). */
function StatusTag({ children }: { children: React.ReactNode }) {
  return (
    <span className='border-primary/30 bg-primary/10 text-foreground inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap'>
      {children}
    </span>
  )
}

function PlanFeatures({ features }: { features: string[] }) {
  return (
    <ul className='text-muted-foreground space-y-2 text-sm'>
      {features.slice(0, 4).map((feature) => (
        <li key={feature} className='flex items-start gap-2'>
          <Check aria-hidden='true' className='text-primary mt-0.5 size-3.5 shrink-0' />
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  )
}

/** A purchasable plan: title, price, first features, and its checkout action pinned to the bottom. */
function PlanCard({
  plan,
  title,
  tag,
  action,
}: {
  plan: PricingPlan
  title: string
  tag?: string | null
  action: React.ReactNode
}) {
  return (
    <Card className='h-full gap-4'>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{plan.description}</CardDescription>
        {tag ? (
          <CardAction>
            <StatusTag>{tag}</StatusTag>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className='space-y-4'>
        <p className='flex items-baseline gap-1'>
          <span className='text-2xl font-semibold tracking-tight tabular-nums'>{formatPrice(plan.price)}</span>
          <span className='text-muted-foreground text-sm'>{plan.priceSuffix.trim()}</span>
        </p>
        <PlanFeatures features={plan.features} />
      </CardContent>
      <CardFooter className='mt-auto'>{action}</CardFooter>
    </Card>
  )
}

function DetailItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid gap-1'>
      <dt className='text-muted-foreground text-xs'>{label}</dt>
      <dd className='text-sm break-all'>{children}</dd>
    </div>
  )
}

export default async function BillingPage() {
  noStore()
  const { data: { user } } = await getCachedUser()
  if (!user) return redirect('/get-started')

  const cookieStore = await cookies()
  const currentOrgId = cookieStore.get('current-org-id')?.value
  if (!currentOrgId) return redirect('/dashboard')

  // Security Check: Only ADMIN/OWNER can access billing
  try {
    await requireOrgRole(currentOrgId, user.id, 'ADMIN')
  } catch {
    return redirect('/dashboard')
  }

  const rpc = await getRPCCaller()

  let org
  try {
    org = await rpc.org.getById({ id: currentOrgId, includeSubscription: true })
  } catch {
    // Org not found or deleted - redirect to dashboard which will auto-switch to valid org
    return redirect('/dashboard')
  }

  if (!org) return redirect('/dashboard')

  const data = {
    status: org.subscription?.status ?? 'inactive',
    planId: org.subscription?.planId ?? null,
    currentPeriodEnd: org.subscription?.currentPeriodEnd ?? null,
    org: org,
  }

  // Accounts for one-time (non-recurring) plan purchases like Starter, which
  // never create a Subscription row -- see lib/constants.ts's
  // resolveEffectivePlanId for why this can't be resolved from `data.planId`
  // alone.
  const resolvedCurrent = resolveEffectivePlanId(
    data.planId,
    (org as { oneTimePlanId?: string | null }).oneTimePlanId
  )

  const isSubActive = data.status === 'active'

  const basicPlan = PRICING_PLANS.find((p) => p.id === PLAN_IDS.PLAN_A)
  const proPlan = PRICING_PLANS.find((p) => p.id === PLAN_IDS.PLAN_B)
  const dealerCorePlan = PRICING_PLANS.find((p) => p.id === PLAN_IDS.PLAN_C)
  // PURCHASABLE_PLANS -- when PARTNER_PLAN_ENABLED is off this resolves to
  // undefined, which hides both the "Purchase Partner" card below and the
  // "Upgrade to Partner" prompt an Agency-plan org would otherwise see.
  const dealerPlusPlan = PURCHASABLE_PLANS.find((p) => p.id === PLAN_IDS.PLAN_D)

  const showRenewal = isSubActive && (data.org.credits < SUBSCRIPTION_RENEWAL_CREDIT_THRESHOLD)
  const upgradeTargetPlan = resolvedCurrent === PLAN_IDS.PLAN_B ? dealerCorePlan : resolvedCurrent === PLAN_IDS.PLAN_C ? dealerPlusPlan : null
  const showUpgrade = isSubActive && !!upgradeTargetPlan
  const hasBasicCredits = !isSubActive && data.org.credits > 0
  const showNonSubscriptionUpgradeCards = !isSubActive
  const showBillingDetails = isSubActive || hasBasicCredits

  const currentForState: PlanId | null = isSubActive
    ? resolvedCurrent
    : hasBasicCredits
      ? PLAN_IDS.PLAN_A
      : PLAN_IDS.free
  const isFreeTierBilling = currentForState === null || currentForState === PLAN_IDS.free
  const currentPlanTitle = isSubActive
    ? (PRICING_PLANS.find((p) => p.id === resolvedCurrent)?.title ?? 'Subscription')
    : hasBasicCredits
      ? 'Starter'
      : 'Free'

  let invoices: {
    id: string;
    amount_paid: number;
    currency: string | null;
    status: string | null;
    hosted_invoice_url: string | null;
    number: string | null;
    created: number | null;
  }[] = []
  if (data.org.stripeCustomerId) {
    const list = await stripe.invoices.list({ customer: data.org.stripeCustomerId, limit: 12 })
    invoices = list.data.map((inv) => ({
      id: inv.id,
      amount_paid: typeof inv.amount_paid === 'number' ? inv.amount_paid : 0,
      currency: inv.currency || 'usd',
      status: inv.status || null,
      hosted_invoice_url: inv.hosted_invoice_url || null,
      number: (inv.number as string | null) || null,
      created: typeof inv.created === 'number' ? inv.created : null,
    }))
  }

  // Data-driven instead of four near-identical blocks: the visible count
  // decides the grid's column count too, so pulling a plan out (e.g.
  // PARTNER_PLAN_ENABLED off, dropping dealerPlusPlan to undefined) reflows
  // the remaining cards evenly instead of leaving an orphaned card.
  const upgradeCards = showNonSubscriptionUpgradeCards
    ? [
        basicPlan && {
          plan: basicPlan,
          title: hasBasicCredits ? basicPlan.title : `Purchase ${basicPlan.title}`,
          tag: hasBasicCredits ? 'Current plan' : null,
          action: (
            <UpgradeSubscriptionButton
              planId={PLAN_IDS.PLAN_A}
              hasActiveSubscription={isSubActive}
              ctaLabel={hasBasicCredits ? 'Buy again' : 'Purchase'}
            />
          ),
        },
        proPlan && {
          plan: proPlan,
          title: `Upgrade to ${proPlan.title}`,
          tag: null,
          action: <UpgradeSubscriptionButton planId={PLAN_IDS.PLAN_B} hasActiveSubscription={isSubActive} />,
        },
        dealerCorePlan && {
          plan: dealerCorePlan,
          title: `Upgrade to ${dealerCorePlan.title}`,
          tag: null,
          action: <UpgradeSubscriptionButton planId={PLAN_IDS.PLAN_C} hasActiveSubscription={isSubActive} />,
        },
        dealerPlusPlan && {
          plan: dealerPlusPlan,
          title: `Upgrade to ${dealerPlusPlan.title}`,
          tag: null,
          action: <UpgradeSubscriptionButton planId={PLAN_IDS.PLAN_D} hasActiveSubscription={isSubActive} />,
        },
      ].filter((c): c is NonNullable<typeof c> => Boolean(c))
    : []

  const upgradeGridClass =
    upgradeCards.length >= 4
      ? 'md:grid-cols-2 xl:grid-cols-4'
      : upgradeCards.length === 3
        ? 'md:grid-cols-3'
        : upgradeCards.length === 2
          ? 'md:grid-cols-2'
          : 'md:grid-cols-1'

  const subscriptionCardCount = 1 + (showRenewal ? 1 : 0) + (showUpgrade ? 1 : 0)
  const subscriptionGridClass =
    subscriptionCardCount === 3 ? 'md:grid-cols-3' : subscriptionCardCount === 2 ? 'md:grid-cols-2' : 'md:grid-cols-1'

  return (
    <div className='flex flex-1 flex-col gap-4 p-4 pt-0'>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
        <DashboardPageHeader
          title='Billing'
          description={<>Credits, plan and invoices for {org.name}.</>}
          actions={
            <Link
              href='/#pricing'
              className='text-foreground decoration-primary/40 hover:decoration-primary text-sm underline underline-offset-4'
            >
              Compare all plans
            </Link>
          }
        />

        {/* Where the organization stands right now. */}
        <Card className='gap-0 py-0'>
          <dl className='grid grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0'>
            <div className='grid gap-1 px-6 py-5'>
              <dt className='text-muted-foreground text-sm'>Available credits</dt>
              <dd className='text-3xl font-semibold tracking-tight tabular-nums'>{data.org.credits}</dd>
              <dd className='text-muted-foreground text-xs'>Used as you run metered features.</dd>
            </div>
            <div className='grid gap-1 px-6 py-5'>
              <dt className='text-muted-foreground text-sm'>Current plan</dt>
              <dd className='text-3xl font-semibold tracking-tight'>{currentPlanTitle}</dd>
              <dd className='text-muted-foreground text-xs'>
                {isSubActive
                  ? data.currentPeriodEnd
                    ? `Renews on ${formatUnixDate(data.currentPeriodEnd)}.`
                    : 'Active subscription.'
                  : isFreeTierBilling
                    ? 'No active subscription. Buy Starter credits or upgrade to a recurring plan.'
                    : 'No active subscription. Buy Starter credits again anytime or upgrade to a recurring plan.'}
              </dd>
            </div>
          </dl>
        </Card>

        {upgradeCards.length > 0 ? (
          <section aria-labelledby='billing-plans' className='grid gap-3'>
            <h2 id='billing-plans' className='text-base font-semibold'>
              Plans
            </h2>
            <div className={`grid grid-cols-1 gap-4 ${upgradeGridClass}`}>
              {upgradeCards.map(({ plan, title, tag, action }) => (
                <PlanCard key={plan.id} plan={plan} title={title} tag={tag} action={action} />
              ))}
            </div>
          </section>
        ) : null}

        {isSubActive ? (
          <section aria-labelledby='billing-subscription' className='grid gap-3'>
            <h2 id='billing-subscription' className='text-base font-semibold'>
              Subscription
            </h2>
            <div className={`grid grid-cols-1 gap-4 ${subscriptionGridClass}`}>
              {showRenewal ? (
                <Card className='border-primary/40 h-full gap-4'>
                  <CardHeader>
                    <CardTitle>Running low on credits</CardTitle>
                    <CardDescription>
                      Renew early to top up now. You have{' '}
                      <span className='text-foreground font-medium tabular-nums'>{data.org.credits}</span> left.
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className='mt-auto'>
                    <RenewSubscriptionButton />
                  </CardFooter>
                </Card>
              ) : null}

              <Card className='h-full gap-4'>
                <CardHeader>
                  <CardTitle>Manage subscription</CardTitle>
                  <CardDescription>
                    Change payment details, view statements or cancel in the Stripe customer portal. If you cancel,
                    you keep your remaining credits.
                  </CardDescription>
                </CardHeader>
                <CardFooter className='mt-auto'>
                  <StripePortalButton />
                </CardFooter>
              </Card>

              {showUpgrade && upgradeTargetPlan ? (
                <PlanCard
                  plan={upgradeTargetPlan}
                  title={`Upgrade to ${upgradeTargetPlan.title}`}
                  action={<UpgradeSubscriptionButton planId={upgradeTargetPlan.id} hasActiveSubscription={isSubActive} />}
                />
              ) : null}
            </div>
          </section>
        ) : null}

        {showBillingDetails ? (
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Billing details</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-6'>
              <dl className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                <DetailItem label='Stripe customer ID'>
                  <span className='font-mono text-xs'>{data.org.stripeCustomerId || 'N/A'}</span>
                </DetailItem>
                <DetailItem label='Subscription ID'>
                  <span className='font-mono text-xs'>{data.org.subscription?.stripeSubscriptionId || 'N/A'}</span>
                </DetailItem>
                <DetailItem label='Status'>
                  <span className='capitalize'>{isSubActive ? data.status : 'Starter'}</span>
                </DetailItem>
                <DetailItem label='Current period ends'>
                  {data.currentPeriodEnd ? formatUnixDate(data.currentPeriodEnd) : 'N/A'}
                </DetailItem>
              </dl>

              <Separator />

              <div className='grid gap-3'>
                <h3 className='text-sm font-semibold'>Invoice history</h3>
                {invoices.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                        <TableHead>
                          <span className='sr-only'>Receipt</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invoices.map((inv) => {
                        const amount = (inv.amount_paid || 0) / 100
                        return (
                          <TableRow key={inv.id}>
                            <TableCell className='text-muted-foreground'>
                              {inv.created ? formatUnixDate(inv.created) : ''}
                            </TableCell>
                            <TableCell className='font-mono text-xs'>{inv.number || inv.id}</TableCell>
                            <TableCell className='capitalize'>{inv.status || ''}</TableCell>
                            <TableCell className='text-right tabular-nums'>
                              {amount.toLocaleString(undefined, { style: 'currency', currency: inv.currency || 'usd' })}
                            </TableCell>
                            <TableCell className='text-right'>
                              {inv.hosted_invoice_url ? (
                                <Link
                                  href={inv.hosted_invoice_url}
                                  target='_blank'
                                  className='text-foreground decoration-primary underline underline-offset-2'
                                >
                                  View<span className='sr-only'> invoice {inv.number || inv.id}</span>
                                </Link>
                              ) : (
                                <span className='text-muted-foreground'>N/A</span>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <p className='text-muted-foreground text-sm'>
                    No invoices yet. They appear here after your first payment.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}
