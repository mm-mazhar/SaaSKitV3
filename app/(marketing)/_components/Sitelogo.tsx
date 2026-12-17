// app/(marketing)/_components/Sitelogo.tsx

import { LogoMark } from '@/components/brand/logo-mark'
import { NEXT_PUBLIC_SITE_NAME } from '@/lib/constants'
import Link from 'next/link'

const SiteLogo = () => {
  return (
    <Link href='/' aria-label='home' className='group flex min-h-[44px] min-w-0 items-center justify-center gap-2.5'>
      <LogoMark className='text-primary size-9 transition-transform duration-200 group-hover:scale-[1.04] sm:size-10 lg:size-11' />
      {/* A span, not a heading: the logo sits in the header and footer of every page, which have their own h1. */}
      <span className='truncate whitespace-nowrap text-base font-semibold tracking-tight text-foreground [font-family:var(--font-display),ui-sans-serif,sans-serif] sm:text-lg lg:text-2xl'>
        {NEXT_PUBLIC_SITE_NAME}
      </span>
    </Link>
  )
}

export default SiteLogo
