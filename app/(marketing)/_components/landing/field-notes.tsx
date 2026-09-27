// app/(marketing)/_components/landing/field-notes.tsx

import { MARKETING_SURFACE_MAX_WIDTH } from '@/components/page-section'
import { TESTIMONIAL_TICKER_ENABLED, TESTIMONIALS, type Testimonial } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Accent, Annotation, SheetHeader } from '@/app/(marketing)/_components/drafting/drafting'
import { PausableTicker } from '@/app/(marketing)/_components/landing/pausable-ticker'

function FieldNote({ note, index, className }: { note: Testimonial; index: number; className?: string }) {
  return (
    <figure className={cn('bg-card flex flex-col gap-5 rounded-lg border p-6', className)}>
      <Annotation aria-hidden='true'>Note {String(index + 1).padStart(2, '0')}</Annotation>
      <blockquote className='font-accent flex-1 text-xl leading-snug text-pretty'>{note.quote}</blockquote>
      <figcaption className='border-t pt-4'>
        <div className='text-sm font-semibold'>{note.name}</div>
        <div className='text-muted-foreground text-xs'>{note.title}</div>
      </figcaption>
    </figure>
  )
}

export function FieldNotes() {
  return (
    <section className='py-24 md:py-32'>
      <div className={cn('mx-auto px-4 sm:px-6 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}>
        <SheetHeader
          sheet='A-105'
          label='Field notes'
          title={
            <>
              What builders <Accent>say</Accent>.
            </>
          }
          description='Teams use this kit to skip the multi-tenant, billing, and access-control groundwork and get straight to building their actual product.'
        />
      </div>

      {TESTIMONIAL_TICKER_ENABLED ? (
        <div className={cn('mx-auto mt-14 w-full', MARKETING_SURFACE_MAX_WIDTH)}>
          <PausableTicker>
            {/* MOBILE: swipe carousel */}
            <div className='md:hidden'>
              <div className='flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-4 [scrollbar-width:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden'>
                {TESTIMONIALS.map((note, index) => (
                  <FieldNote key={note.name} note={note} index={index} className='w-[280px] flex-none snap-start' />
                ))}
              </div>
              <p className='text-muted-foreground pb-4 text-center text-xs'>Swipe to read more →</p>
            </div>

            {/* DESKTOP: marquee; the second copy makes the loop seamless */}
            <div className='hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] md:block'>
              <div className='flex gap-6 py-4'>
                {[0, 1].map((copy) => (
                  <div key={copy} className='animate-marquee flex gap-6' aria-hidden={copy === 1 ? 'true' : undefined}>
                    {TESTIMONIALS.map((note, index) => (
                      <FieldNote key={note.name} note={note} index={index} className='w-[380px] flex-none' />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </PausableTicker>
        </div>
      ) : (
        <div className={cn('mx-auto mt-14 grid gap-6 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-3 lg:px-8', MARKETING_SURFACE_MAX_WIDTH)}>
          {TESTIMONIALS.slice(0, 6).map((note, index) => (
            <FieldNote key={note.name} note={note} index={index} />
          ))}
        </div>
      )}
    </section>
  )
}
