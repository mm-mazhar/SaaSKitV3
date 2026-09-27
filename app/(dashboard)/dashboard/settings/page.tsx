// app/(dashboard)/dashboard/settings/page.tsx

import { DashboardPageHeader } from '@/app/(dashboard)/_components/page-header'
import { getCachedUser } from '@/app/lib/supabase/server'
import { UserSettingsForm } from '@/app/(dashboard)/_components/user-settings-form'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { getRPCCaller } from '@/lib/orpc/rsc-client'
import { unstable_noStore as noStore } from 'next/cache'
import { redirect } from 'next/navigation'

export default async function SettingPage() {
  noStore()
  const { data: { user } } = await getCachedUser()

  if (!user) {
    return redirect('/get-started')
  }

  const rpc = await getRPCCaller()
  const data = await rpc.user.getSettings()

  return (
    <div className='flex flex-1 flex-col gap-4 p-4 pt-0'>
      <DashboardPageHeader title='Settings' description='Your profile and how the app looks for you.' />

      <Card className='max-w-2xl'>
        <CardHeader>
          <CardTitle>
            <h2>Profile</h2>
          </CardTitle>
          <CardDescription>Your display name and color scheme. Changes apply after you save.</CardDescription>
        </CardHeader>
        <CardContent>
          <UserSettingsForm
            defaultName={data?.name ?? null}
            defaultEmail={data?.email ?? ''}
            defaultColorScheme={data?.colorScheme ?? null}
          />
        </CardContent>
      </Card>
    </div>
  )
}
