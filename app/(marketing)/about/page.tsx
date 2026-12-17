// app/(marketing)/about/page.tsx

import {
  Accent,
  Annotation,
  DRAFTING_CONTAINER,
  DraftingPageHeader,
  HATCH_CLASS,
  SheetHeader,
} from '@/app/(marketing)/_components/drafting/drafting'
import { cn } from '@/lib/utils'
import { Globe, Lightbulb, Rocket, Sparkles, Target, Users, type LucideIcon } from 'lucide-react'

const ABOUT = {
  subtitle: 'Building the future of web development with beautiful, reusable components.',
  mission:
    'Our mission is to democratize web development by providing high-quality, customizable components that help developers build stunning websites quickly and efficiently.',
  vision:
    'We envision a world where creating beautiful websites is accessible to everyone, regardless of their design or development experience.',
}

const BRIEF: { label: string; title: string; body: string; icon: LucideIcon }[] = [
  { label: 'Brief 01', title: 'Our Mission', body: ABOUT.mission, icon: Rocket },
  { label: 'Brief 02', title: 'Our Vision', body: ABOUT.vision, icon: Target },
]

const VALUES: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: 'Innovation',
    description: 'We constantly push boundaries and explore new possibilities to create cutting-edge solutions.',
    icon: Lightbulb,
  },
  {
    title: 'Collaboration',
    description: 'We believe in the power of teamwork and diverse perspectives to achieve extraordinary results.',
    icon: Users,
  },
  {
    title: 'Excellence',
    description: 'We strive for perfection in everything we do, consistently delivering high-quality work.',
    icon: Sparkles,
  },
  {
    title: 'Impact',
    description: "We measure our success by the positive difference we make in people's lives and businesses.",
    icon: Globe,
  },
]

export default function AboutPage() {
  return (
    <>
      <DraftingPageHeader
        sheet='A-201'
        label='Design brief'
        title={
          <>
            About <Accent>us</Accent>.
          </>
        }
        description={ABOUT.subtitle}
      />

      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        <div className='grid border-t border-l md:grid-cols-2'>
          {BRIEF.map((item) => (
            <article key={item.title} className='flex flex-col gap-6 border-r border-b p-6 md:p-10'>
              <div className='flex items-center justify-between'>
                <Annotation>{item.label}</Annotation>
                <item.icon aria-hidden='true' className='text-primary size-5 stroke-[1.5]' />
              </div>
              <h2 className='text-3xl font-semibold tracking-tight md:text-4xl'>{item.title}</h2>
              <p className={cn('text-muted-foreground rounded-md border p-5 text-lg leading-relaxed', HATCH_CLASS)}>
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className={cn(DRAFTING_CONTAINER, 'pb-24 md:pb-32')}>
        <SheetHeader
          sheet='A-202'
          label='Core values'
          title={
            <>
              The principles we <Accent>build</Accent> by.
            </>
          }
          description='The principles that guide everything we do and every decision we make.'
        />

        <ol className='mt-12 border-b'>
          {VALUES.map((value, index) => (
            <li
              key={value.title}
              className='group hover:bg-muted/40 grid gap-3 border-t px-2 py-7 transition-colors md:grid-cols-12 md:gap-6 md:px-4'
            >
              <div className='flex items-center gap-4 md:col-span-5'>
                <span
                  aria-hidden='true'
                  className='font-annotation text-muted-foreground group-hover:text-foreground text-sm transition-colors'
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <value.icon aria-hidden='true' className='text-primary size-5 shrink-0 stroke-[1.5]' />
                <h3 className='text-xl font-semibold tracking-tight'>{value.title}</h3>
              </div>
              <p className='text-muted-foreground leading-relaxed md:col-span-7'>{value.description}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
