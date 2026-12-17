// app/(marketing)/_components/footer.tsx

import {
  Accent,
  Annotation,
  DRAFTING_CONTAINER,
  Ruler,
  SheetGrid,
} from '@/app/(marketing)/_components/drafting/drafting'
import SiteLogo from '@/app/(marketing)/_components/Sitelogo'
import { Button } from '@/components/ui/button'
import { getCompanyDetails } from '@/lib/company'
import { APP_DESCRIPTION_LONG, SOCIAL_LINKS } from '@/lib/constants'
import Link from 'next/link'
import { type IconType } from 'react-icons'
import { FaLinkedinIn } from 'react-icons/fa6'
import { SiFacebook, SiInstagram, SiTiktok, SiX, SiYoutube } from 'react-icons/si'

const links = [
  { title: 'Privacy', href: '/privacy-policy' },
  { title: 'Terms', href: '/terms' },
  { title: 'Contact', href: '/contact' },
  { title: 'FAQs', href: '/faqs' },
  { title: 'About', href: '/about' },
]

const socials: { label: string; href: string; icon: IconType }[] = [
  { label: 'X', href: SOCIAL_LINKS.twitter, icon: SiX },
  { label: 'LinkedIn', href: SOCIAL_LINKS.linkedin, icon: FaLinkedinIn },
  { label: 'Facebook', href: SOCIAL_LINKS.facebook, icon: SiFacebook },
  { label: 'YouTube', href: SOCIAL_LINKS.youtube, icon: SiYoutube },
  { label: 'Instagram', href: SOCIAL_LINKS.instagram, icon: SiInstagram },
  { label: 'TikTok', href: SOCIAL_LINKS.tiktok, icon: SiTiktok },
]

type FooterSectionProps = {
  isAuthenticated?: boolean
}

export default function FooterSection({ isAuthenticated = false }: FooterSectionProps) {
  const { legalName } = getCompanyDetails()

  return (
    <footer className='w-full pt-8 pb-8'>
      <div className={DRAFTING_CONTAINER}>
        {/* Closing call to action, set as the final sheet of the drawing set. */}
        <div className='bg-card relative isolate mb-16 overflow-hidden rounded-xl border px-6 py-10 md:px-12 md:py-14'>
          <SheetGrid />
          <div aria-hidden='true' className='flex items-end justify-between gap-4'>
            <Annotation>
              <span className='text-foreground'>A-900</span> · Issued for construction
            </Annotation>
            <Annotation className='hidden sm:inline'>Built for teams that ship</Annotation>
          </div>
          <Ruler className='mt-3' />
          <div className='mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between'>
            <div className='max-w-2xl space-y-4'>
              <h2 className='text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance md:text-5xl'>
                Stop rebuilding the same SaaS <Accent>plumbing</Accent>.
              </h2>
              <p className='text-muted-foreground leading-relaxed md:text-lg'>
                Organizations, workspaces, roles, and billing are already wired together. Start your account and see it
                for yourself.
              </p>
            </div>
            <div className='flex shrink-0 flex-col gap-3 sm:flex-row'>
              <Button asChild size='lg' className='h-11 min-h-[44px] px-6 font-semibold'>
                <Link href={isAuthenticated ? '/dashboard' : '/get-started'}>
                  {isAuthenticated ? 'Dashboard' : 'Get Started'}
                </Link>
              </Button>
              <Button asChild size='lg' variant='outline' className='h-11 min-h-[44px] px-6 font-semibold'>
                <Link href='/faqs'>Review FAQs</Link>
              </Button>
            </div>
          </div>
        </div>

        <div className='grid gap-10 border-t pt-10 md:grid-cols-12'>
          <div className='flex flex-col items-start gap-4 md:col-span-5'>
            <SiteLogo />
            <p className='text-muted-foreground max-w-md text-sm leading-6'>{APP_DESCRIPTION_LONG}</p>
          </div>

          <nav aria-label='Footer' className='md:col-span-4'>
            <Annotation className='mb-4 block'>Index</Annotation>
            <ul className='grid grid-cols-2 gap-x-6 text-sm'>
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className='text-muted-foreground hover:text-foreground inline-flex min-h-[44px] min-w-[44px] items-center transition-colors'>
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className='md:col-span-3'>
            <Annotation className='mb-4 block'>Follow</Annotation>
            <ul className='grid w-fit grid-cols-6 gap-2 lg:grid-cols-3'>
              {socials.map((social) => (
                <li key={social.label}>
                  <Link
                    href={social.href}
                    aria-label={social.label}
                    className='text-muted-foreground hover:text-foreground hover:border-foreground/40 flex size-[44px] items-center justify-center rounded-sm border transition-colors'
                  >
                    <social.icon aria-hidden='true' size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className='mt-10 flex flex-col items-start justify-between gap-2 border-t pt-6 sm:flex-row sm:items-center'>
          <Annotation>
            © {new Date().getFullYear()} {legalName}. All rights reserved.
          </Annotation>
          <Annotation aria-hidden='true'>Sheet A-900 of A-900</Annotation>
        </div>
      </div>
    </footer>
  )
}
