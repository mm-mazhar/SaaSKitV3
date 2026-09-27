// app/(dashboard)/_components/nav-user.tsx

'use client'

import {
  Bell,
  Building2,
  EllipsisVertical,
  CreditCard,
  Settings,
  Shield,
  Sparkles
} from 'lucide-react'

import { LogoutButton } from '@/app/(dashboard)/_components/LogoutButton'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/app/(dashboard)/_components/sidebar'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CREDIT_REMINDER_THRESHOLD, PLAN_IDS, PRICING_PLANS, PURCHASABLE_PLANS, type PlanId } from '@/lib/constants'
import Link from 'next/link'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { HOVER_MENU_MOTION_CLASS, useHoverMenu } from '@/app/(dashboard)/_components/use-hover-menu'

export type NavUserUser = {
  name: string
  email: string
  avatar: string
}

export type NavUserProps = {
  user: NavUserUser
  currentPlanId?: PlanId | null
  creditsUsed?: number
  creditsTotal?: number
  exhausted?: boolean
  role?: string | null
  isSuperAdmin?: boolean
}

// Nothing to subscribe to: the snapshot only differs between server and client.
const subscribeToNothing = () => () => {}

export function NavUser({
  user,
  currentPlanId,
  creditsUsed,
  exhausted,
  role,
  isSuperAdmin,
}: NavUserProps) {
  const { isMobile } = useSidebar()
  const hoverMenu = useHoverMenu()
  // false on the server and during hydration, true on the client after that.
  const mounted = React.useSyncExternalStore(subscribeToNothing, () => true, () => false)
  
  const isPrivileged = role === 'OWNER' || role === 'ADMIN'
  const isSuperAdminUser = !!isSuperAdmin

  if (!mounted) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton>
            <Avatar className='h-8 w-8 rounded-lg'>
              <AvatarFallback className='rounded-lg'>ME</AvatarFallback>
            </Avatar>
            <div className='grid flex-1 text-left text-sm leading-tight'>
              <span className='truncate font-medium'>User</span>
              <span className='truncate text-xs'>Loading...</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu modal={false} {...hoverMenu.menuProps}>
          <DropdownMenuTrigger asChild {...hoverMenu.triggerProps}>
            <SidebarMenuButton
              size='lg'
              className='relative data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0'
            >
              <Avatar className='h-8 w-8 rounded-lg'>
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className='rounded-lg'>ME</AvatarFallback>
              </Avatar>
              <div className='grid flex-1 text-left text-sm leading-tight'>
                <span className='truncate font-medium'>{user.name}</span>
                <span className='truncate text-xs'>{user.email}</span>
              </div>
              <EllipsisVertical aria-hidden='true' className='text-sidebar-foreground/60 group-hover/menu-item:text-sidebar-foreground in-data-[state=open]:text-sidebar-foreground ml-auto size-4 transition-colors' />
              {(() => {
                const remaining = creditsUsed ?? 0
                // Notification Logic:
                // 1. If exhausted: YES
                // 2. If Pro plan (or any non-PAYG/non-Free plan): Only if remaining <= CREDIT_REMINDER_THRESHOLD (10)
                // 3. If Free/PAYG: Maybe different logic? For now assume threshold applies universally,
                //    BUT user complained they have 250 credits and still see red dot.
                //    This means remaining (250) <= 10 is false.
                //    So why is it showing? Maybe exhausted is true?
                
                // Let's debug by simplifying:
                // Only show if exhausted OR (remaining <= threshold AND remaining >= 0)
                const showNotification = exhausted || (remaining <= CREDIT_REMINDER_THRESHOLD)
                
                return showNotification ? (
                  <span className='absolute -top-0.5 -right-0.5 size-2 rounded-full bg-destructive' />
                ) : null
              })()}
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            {...hoverMenu.contentProps}
            className={cn('w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg', HOVER_MENU_MOTION_CLASS)}
            side={isMobile ? 'bottom' : 'right'}
            align='end'
            sideOffset={4}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <DropdownMenuLabel className='p-0 font-normal'>
              <div className='flex items-center gap-2 px-1 py-1.5 text-left text-sm'>
                <Avatar className='h-8 w-8 rounded-lg'>
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback className='rounded-lg'>ME</AvatarFallback>
                </Avatar>
                <div className='grid flex-1 text-left text-sm leading-tight'>
                  <span className='truncate font-medium'>{user.name}</span>
                  <span className='truncate text-xs'>{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {isPrivileged && (
              <DropdownMenuItem asChild>
                <Link
                  href='/#pricing'
                  className='flex items-center text-sm gap-2'
                >
                  <Sparkles />
                  {(() => {
                    // PURCHASABLE_PLANS, not a hardcoded [free, A, B, C, D] --
                    // when Partner is disabled (PARTNER_PLAN_ENABLED in
                    // lib/constants.ts) it must drop off the end of this list
                    // too, so an Agency org sees itself as already on the top
                    // plan instead of being offered an "Upgrade to Partner"
                    // that no longer exists to buy.
                    const planOrder = PURCHASABLE_PLANS.map((p) => p.id)
                    const titleFor = (id: PlanId) => PRICING_PLANS.find((p) => p.id === id)?.title ?? id
                    const currentIndex = planOrder.findIndex((id) => id === currentPlanId)
                    const currentTitle = currentIndex >= 0 ? titleFor(planOrder[currentIndex]) : 'Free'
                    const nextPlanId = planOrder[Math.min(currentIndex + 1, planOrder.length - 1)]
                    const isTopPlan = currentIndex >= 0 && currentIndex === planOrder.length - 1

                    return isTopPlan ? (
                      <span className="text-foreground font-semibold">{currentTitle}</span>
                    ) : (
                      <>
                        <span className="text-foreground font-semibold">{currentTitle},</span>Upgrade to{' '}
                        <span className="text-foreground font-semibold">{titleFor(nextPlanId)}</span>
                      </>
                    )
                  })()}
                </Link>
              </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuSub>
                {isSuperAdminUser && (
                  <DropdownMenuItem asChild>
                    <Link href='/admin' className='flex items-center gap-2'>
                      <Shield />
                      <span>Super Admin</span>
                    </Link>
                  </DropdownMenuItem>
                )}
              
                <DropdownMenuSubTrigger className='gap-2'>
                  <Settings />
                  Settings
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem asChild>
                    <Link href='/dashboard/settings' className='flex items-center gap-2'>
                      <Settings />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  {isPrivileged && (
                  <DropdownMenuItem asChild>
                    <Link href='/dashboard/settings/organization' className='flex items-center gap-2'>
                      <Building2 />
                      Organization
                    </Link>
                  </DropdownMenuItem>
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {isPrivileged && (
              <DropdownMenuItem asChild>
                <Link
                  href='/dashboard/billing'
                  className='flex items-center gap-2'
                >
                  <CreditCard />
                  Billing
                </Link>
              </DropdownMenuItem>
              )}
              {(() => {
                const remaining = creditsUsed ?? 0
                const hasNotification = !!(exhausted || remaining <= CREDIT_REMINDER_THRESHOLD)
                let tooltipText = `Credits: ${remaining}`
                if (exhausted || remaining === 0) {
                  tooltipText = 'Renew Now or Upgrade'
                } else if (remaining <= CREDIT_REMINDER_THRESHOLD) {
                  tooltipText = 'Low Credits'
                }
                return (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuItem className='gap-2'>
                        <span className='relative inline-flex h-5 w-5 items-center justify-center'>
                          <Bell className='size-4' />
                          {hasNotification ? (
                            <span className='absolute -top-0.5 -right-0.5 size-2 rounded-full bg-destructive' />
                          ) : null}
                        </span>
                        <span>Notifications</span>
                      </DropdownMenuItem>
                    </TooltipTrigger>
                    <TooltipContent sideOffset={8}>{tooltipText}</TooltipContent>
                  </Tooltip>
                )
              })()}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <LogoutButton />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
