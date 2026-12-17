// app/(marketing)/layout.tsx

import { DRAFTING_FONT_VARIABLES } from '@/app/(marketing)/_components/drafting/fonts'
import FooterSection from '@/app/(marketing)/_components/footer'
import { HeroHeader } from '@/app/(marketing)/_components/header'
import { getCachedUser } from '@/app/lib/supabase/server'
import { ToastProvider } from '@/components/ToastProvider'
import { QueryProvider } from '@/components/providers/query-provider'

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const {
    data: { user },
  } = await getCachedUser()

  return (
    <QueryProvider>
      <ToastProvider>
        <div className={`flex min-h-screen flex-col ${DRAFTING_FONT_VARIABLES}`}>
          <HeroHeader initialUser={user} />
          <main>{children}</main>
          <FooterSection isAuthenticated={!!user} />
        </div>
      </ToastProvider>
    </QueryProvider>
  )
}
