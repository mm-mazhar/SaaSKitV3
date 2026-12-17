// app/(marketing)/terms/page.tsx

import { Accent, DRAFTING_CONTAINER, DraftingPageHeader } from '@/app/(marketing)/_components/drafting/drafting'
import { cn } from '@/lib/utils'

export default function TermsPage() {
  return (
    <>
      <DraftingPageHeader
        sheet='S-01'
        label='General conditions'
        title={
          <>
            Terms and <Accent>Conditions</Accent>.
          </>
        }
      />

      <section className={cn(DRAFTING_CONTAINER, 'pb-24')}>
        {/* Document sheet: margin rule on the left, measure capped for comfortable reading.
            53ch ≈ 68 characters of Inter prose per line: `ch` is the width of "0", which is
            ~30% wider than average running text. */}
        <div className='border-t pt-10 md:grid md:grid-cols-12 md:gap-6'>
          <div className='text-muted-foreground max-w-[53ch] space-y-4 border-l pl-6 text-base leading-relaxed md:col-span-8 md:col-start-4'>
          <p>
            
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.

          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
        
          Vestibulum ante ipsum primis in faucibus orci luctus et ultrices
          posuere cubilia curae; Morbi lacinia molestie dui.
        
          Praesent blandit dolor. Sed non quam. In vel mi sit amet augue
          congue elementum.
        
          Morbi in ipsum sit amet pede facilisis laoreet. Donec lacus nunc,
          viverra nec, blandit vel, egestas et, augue.
          </p>
          </div>
        </div>
      </section>
    </>
  )
}
