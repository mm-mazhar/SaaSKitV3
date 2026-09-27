// app/(marketing)/_components/header.tsx

'use client'
import { Themetoggle } from '@/components/Themetoggle'
import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { type User } from '@supabase/supabase-js'
import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import LogoutButton from './HeaderLogoutButton'
import SiteLogo from './Sitelogo'

// 44px tall hit areas; hover darkens to the foreground (green text on paper is only ~2.2:1).
const NAV_LINK_CLASS =
  'text-muted-foreground hover:text-foreground inline-flex min-h-[44px] min-w-[44px] items-center justify-center duration-150'
// Below lg the CTAs live in the tap-driven mobile menu, so they get a full touch target there.
const TOUCH_CTA_CLASS = 'max-lg:min-h-[44px]'

const menuItems = [
  { name: 'Features', href: '/#features' },
  { name: 'How It Works', href: '/#how-it-works' },
  { name: 'FAQs', href: '/faqs' },
  { name: 'About', href: '/about' },
]

interface HeroHeaderProps {
  initialUser: User | null
}

export const HeroHeader = ({ initialUser }: HeroHeaderProps) => {
  const [menuState, setMenuState] = React.useState(false)
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])
  return (
    <header>
      <nav
        data-state={menuState && 'active'}
        className='fixed z-20 w-full px-2'
      >
        <div
          className={cn(
            `mx-auto mt-1 px-5 rounded-2xl border border-transparent relative overflow-hidden ${MARKETING_SURFACE_MAX_WIDTH}`,
            isScrolled && 'bg-background/50 backdrop-blur-lg border'
          )}
        >
          <div className='relative flex flex-wrap items-center justify-between gap-6 py-2 lg:gap-0 lg:py-3'>
            <div className='flex w-full justify-between lg:w-auto'>
              <SiteLogo />

              <button
                type='button'
                onClick={() => setMenuState(!menuState)}
                aria-label={menuState ? 'Close Menu' : 'Open Menu'}
                aria-expanded={menuState}
                aria-controls='marketing-menu'
                className='relative z-20 -m-2.5 -mr-4 block min-h-[44px] min-w-[44px] cursor-pointer p-2.5 lg:hidden'
              >
                <Menu className='in-data-[state=active]:rotate-180 in-data-[state=active]:scale-0 in-data-[state=active]:opacity-0 m-auto size-6 duration-200' />
                <X className='in-data-[state=active]:rotate-0 in-data-[state=active]:scale-100 in-data-[state=active]:opacity-100 absolute inset-0 m-auto size-6 -rotate-180 scale-0 opacity-0 duration-200' />
              </button>
            </div>

            <div className='hidden flex-1 justify-center lg:flex'>
              <ul className='flex gap-8 text-sm'>
                {menuItems.map((item, index) => (
                  <li key={index}>
                    <Link href={item.href} className={NAV_LINK_CLASS}>
                      <span>{item.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div id='marketing-menu' className='bg-background in-data-[state=active]:block lg:in-data-[state=active]:flex mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-foreground/10 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none dark:lg:bg-transparent'>
              <div className='lg:hidden'>
                <ul className='space-y-6 text-base'>
                  {menuItems.map((item, index) => (
                    <li key={index}>
                      <Link href={item.href} className={NAV_LINK_CLASS}>
                        <span>{item.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className='flex w-full flex-col space-y-3 sm:flex-row sm:gap-3 sm:space-y-0 md:w-fit'>
                  {initialUser ? (
                    <>
                      <Button asChild variant='default' size='sm' className={TOUCH_CTA_CLASS}>
                        <Link href='/dashboard'>
                          <span>Dashboard</span>
                        </Link>
                      </Button>
                      <LogoutButton />
                      
                      <Themetoggle isAuthenticated={true} />
                    </>
                  ) : (
                    <>
                     
                      {/* <Button
                  asChild
                  variant='outline'
                  size='sm'
                  className={cn(isScrolled && 'lg:hidden')}
                >
                  <Link href='#'>
                    <span>Login</span>
                  </Link>
                </Button> */}
                      <Button
                        asChild
                        variant='default'
                        size='sm'
                        className={cn(isScrolled && 'lg:hidden', 'font-bold', TOUCH_CTA_CLASS)}
                      >
                        <Link href='/get-started'>
                          <span>Get Started</span>
                        </Link>
                      </Button>
                      {/* <Button
                  asChild
                  size='sm'
                  className={cn(isScrolled && 'lg:hidden')}
                >
                  <Link href='#'>
                    <span>Sign Up</span>
                  </Link>
                </Button> */}

                      <Button
                        asChild
                        size='sm'
                        variant='default'
                        className={cn(isScrolled ? 'lg:inline-flex' : 'hidden', 'font-bold', TOUCH_CTA_CLASS)}
                      >
                        <Link href='/get-started'>
                          <span>Get Started</span>
                        </Link>
                      </Button>
                      <Themetoggle isAuthenticated={false} />
                    </>
                  )}
                </div>
            </div>
          </div>
        </div>
      </nav>
    </header>
  )
}
