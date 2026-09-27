// app/(dashboard)/dashboard/settings/organization/page.tsx

import { DashboardPageHeader } from '@/app/(dashboard)/_components/page-header'
import { MemberRoleSelect } from '@/app/(dashboard)/_components/member-role-select'
import { BillingAccessToggle } from '@/app/(dashboard)/_components/billing-access-toggle'
import { InviteMemberDialog } from '@/app/(dashboard)/_components/invite-member-dialog'
import { WorkspaceAccessDialog } from '@/app/(dashboard)/_components/workspace-access-dialog'
import { DeleteOrgButton } from '@/app/(dashboard)/_components/delete-org-button'
import { getCachedUser } from '@/app/lib/supabase/server'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'
import { OrgNameForm } from '@/app/(dashboard)/_components/org-name-form'
import { PendingInvitesList } from '@/app/(dashboard)/_components/pending-invites-list'
import { RemoveMemberButton } from '@/app/(dashboard)/_components/remove-member-button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InvitationService } from '@/lib/services/invitation-service'
import { getRPCCaller } from '@/lib/orpc/rsc-client'
import { unstable_noStore as noStore } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireOrgRole } from '@/lib/auth/guards'
import { PLAN_IDS, resolveEffectivePlanId } from '@/lib/constants'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/** Up to two initials from a name or email, for the avatar fallback. */
function initialsFor(label: string) {
  const words = label.split('@')[0].split(/[\s._-]+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

export default async function OrganizationSettingsPage() {
  noStore()
  const { data: { user } } = await getCachedUser()

  if (!user) {
    return redirect('/get-started')
  }

  const rpc = await getRPCCaller()
  
  const cookieStore = await cookies()
  const currentOrgId = cookieStore.get('current-org-id')?.value
  const organizations = await rpc.org.list() as { id: string; name: string; slug: string; members: { role: string }[] }[]
  
  // Validate membership
  const isMember = currentOrgId && organizations.some((org: { id: string }) => org.id === currentOrgId)
  const effectiveOrgId = isMember ? currentOrgId : (organizations[0]?.id ?? null)

  if (!effectiveOrgId) {
    return (
      <div className='flex h-[50vh] items-center justify-center'>
        <p className='text-muted-foreground'>No organization found.</p>
      </div>
    )
  }

  // SECURITY GUARD: Only ADMIN or OWNER can access this page.
  try {
    await requireOrgRole(effectiveOrgId, user.id, 'ADMIN')
  } catch {
    return redirect('/dashboard')
  }

  const org = await rpc.org.getById({ id: effectiveOrgId, includeSubscription: true })
  
  if (!org) {
    return (
      <div className='flex h-[50vh] items-center justify-center'>
        <p className='text-muted-foreground'>Organization not found.</p>
      </div>
    )
  }

  const currentUserMembership = org.members.find((m: { userId: string }) => m.userId === user.id)
  // Free-plan organizations cannot invite team members -- mirrors the server-side
  // gate in InvitationService.createInvite so the UI doesn't just fail silently.
  const isFreePlan = resolveEffectivePlanId(
    (org as { subscription?: { planId?: string | null } }).subscription?.planId,
    (org as { oneTimePlanId?: string | null }).oneTimePlanId
  ) === PLAN_IDS.free

  const invites = await rpc.org.getInvites()
  // Workspaces the CURRENT viewer can access -- used as the invite dialog's default
  // selection (an inviter can never grant access to a workspace they can't see).
  const invitableWorkspaces = await rpc.workspace.list() as { id: string; name: string; slug: string }[]

  const ownedOrganizations = organizations.filter((o: { members: { role: string }[] }) => o.members[0]?.role === 'OWNER')
  const transferTargets = ownedOrganizations
    .filter((o) => o.id !== org.id)
    .map((o) => ({ id: o.id, name: o.name }))

  return (
    <div className='flex flex-1 flex-col gap-4 p-4 pt-0'>
      <DashboardPageHeader
        title='Organization'
        description={<>Name, members and invitations for {org.name}.</>}
      />
      <Tabs defaultValue='members' className='gap-4'>
        <TabsList>
          <TabsTrigger value='general'>General</TabsTrigger>
          <TabsTrigger value='members'>Members</TabsTrigger>
        </TabsList>
        <TabsContent value='general' className='grid max-w-2xl gap-4'>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Organization name</h2>
              </CardTitle>
              <CardDescription>
                This is your organization&apos;s visible name.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrgNameForm orgId={org.id} defaultName={org.name} />
            </CardContent>
          </Card>
          <Card className='border-destructive/40'>
            <CardHeader>
              <CardTitle className='text-destructive'>
                <h2>Danger zone</h2>
              </CardTitle>
              <CardDescription>Delete the organization and all its workspaces.</CardDescription>
            </CardHeader>
            <CardContent>
              {org.isPrimary ? (
                <p className='text-sm text-muted-foreground'>
                  Primary organization cannot be deleted.
                </p>
              ) : (
                <>
                  {org.members.find((m: { userId: string; role: string }) => m.userId === user.id)?.role ===
                  'OWNER' ? (
                    <DeleteOrgButton
                      orgId={org.id}
                      orgName={org.name}
                      credits={org.credits}
                      transferTargets={transferTargets}
                    />
                  ) : (
                    <div className='flex flex-col gap-2'>
                      <Button variant='destructive' disabled className='w-fit'>
                        Delete Organization
                      </Button>
                      <p className='text-xs text-muted-foreground'>
                        Only owners can delete the organization.
                      </p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value='members' className='grid max-w-2xl gap-4'>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Members</h2>
              </CardTitle>
              <CardDescription>
                Manage who has access to this organization.
              </CardDescription>
              <CardAction>
                <InviteMemberDialog
                  orgId={org.id}
                  workspaces={invitableWorkspaces}
                  disabled={isFreePlan}
                  isOwner={currentUserMembership?.role === 'OWNER'}
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              <ul className='divide-y'>
                {org.members.map((member: { id: string; userId: string; role: string; canManageBilling?: boolean; user?: { name?: string; email?: string } }) => (
                  <li
                    key={member.id}
                    className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0'
                  >
                    <div className='flex min-w-0 items-center gap-4'>
                      <Avatar>
                        <AvatarImage src={`https://avatar.vercel.sh/${member.userId}`} alt='' />
                        <AvatarFallback>{initialsFor(member.user?.name || member.user?.email || '?')}</AvatarFallback>
                      </Avatar>
                      <div className='min-w-0'>
                        <p className='truncate text-sm font-medium leading-none'>
                          {member.user?.name || member.user?.email || `User ID: ${member.userId.substring(0, 8)}...`}
                        </p>
                        {member.user?.name && (
                          <p className='mt-1 truncate text-xs text-muted-foreground'>
                            {member.user.email}
                          </p>
                        )}
                        <div className='mt-2 flex flex-wrap items-center gap-3'>
                          <MemberRoleSelect
                            memberId={member.userId}
                            initialRole={member.role}
                            currentUserId={user.id}
                            currentUserRole={currentUserMembership?.role ?? 'MEMBER'}
                            orgId={org.id}
                          />
                          {currentUserMembership?.role === 'OWNER' && member.role === 'ADMIN' && (
                            <BillingAccessToggle
                              targetUserId={member.userId}
                              initialCanManageBilling={member.canManageBilling ?? false}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                    <div className='flex items-center gap-1'>
                      {(() => {
                        const viewerRole = currentUserMembership?.role ?? 'MEMBER'
                        const isSelf = member.userId === user.id
                        const canManageAccess =
                          !isSelf &&
                          member.role !== 'OWNER' &&
                          (viewerRole === 'OWNER' || (viewerRole === 'ADMIN' && member.role === 'MEMBER'))
                        if (!canManageAccess) return null
                        return (
                          <WorkspaceAccessDialog
                            targetUserId={member.userId}
                            targetLabel={member.user?.name || member.user?.email || 'this member'}
                          />
                        )
                      })()}
                      <RemoveMemberButton
                        targetUserId={member.userId}
                        targetRole={member.role}
                        currentUserId={user.id}
                        currentUserRole={currentUserMembership?.role ?? 'MEMBER'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {invites.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Invitations</h2>
                </CardTitle>
                <CardDescription>
                  Invitations sent from this organization.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PendingInvitesList
                  invites={invites.map((i: { id: string; email: string; invitee: { name: string }; role: string; status: string; expiresAt: Date; token: string }) => ({
                    id: i.id,
                    email: i.email,
                    name: i.invitee.name,
                    role: i.role,
                    status: i.status,
                    expiresAt: new Date(i.expiresAt).toISOString(),
                    link: InvitationService.getInviteLink(i.token),
                  }))}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
