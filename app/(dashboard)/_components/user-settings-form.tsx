// app/(dashboard)/_components/user-settings-form.tsx

'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/app/(dashboard)/_components/ui/select'
import { useToast } from '@/components/ToastProvider'
import { orpc } from '@/lib/orpc/client'
import { useORPCMutation } from '@/hooks/use-orpc-mutation'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { COLOR_SCHEME_LABELS, COLOR_SCHEMES, DEFAULT_COLOR_SCHEME, type ColorScheme } from '@/lib/constants'

interface UserSettingsFormProps {
  defaultName: string | null
  defaultEmail: string
  defaultColorScheme: string | null
}

/**
 * A dot in the scheme's own accent: the scheme class redefines --primary on this element,
 * so `bg-primary` resolves to that scheme's color in the current light/dark mode.
 */
function SchemeSwatch({ scheme }: { scheme: ColorScheme }) {
  return <span aria-hidden='true' className={cn(scheme, 'bg-primary ring-border size-3 shrink-0 rounded-full ring-1')} />
}

export function UserSettingsForm({ defaultName, defaultEmail, defaultColorScheme }: UserSettingsFormProps) {
  const initialName = defaultName ?? ''
  const initialColorScheme = defaultColorScheme ?? DEFAULT_COLOR_SCHEME
  const [name, setName] = React.useState(initialName)
  const [colorScheme, setColorScheme] = React.useState(initialColorScheme)
  const { show } = useToast()
  const router = useRouter()
  const fieldId = React.useId()

  const { mutate, isPending } = useORPCMutation(() =>
    orpc.user.updateProfile.mutationOptions({
      onSuccess: () => {
        show({ title: 'Saved', description: 'Settings updated successfully', variant: 'success' })
        router.refresh()
      },
      onError: (err: Error) => {
        show({ title: 'Error', description: err.message, variant: 'error' })
      },
    })
  )

  const isDirty = name !== initialName || colorScheme !== initialColorScheme

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    mutate({ name, colorScheme })
  }

  return (
    <form onSubmit={handleSubmit} className='grid gap-6'>
      <div className='grid gap-2'>
        <Label htmlFor={`${fieldId}-name`}>Name</Label>
        <Input
          id={`${fieldId}-name`}
          type='text'
          autoComplete='name'
          placeholder='Your name'
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className='grid gap-2'>
        <Label htmlFor={`${fieldId}-email`}>Email</Label>
        <Input
          id={`${fieldId}-email`}
          type='email'
          readOnly
          aria-describedby={`${fieldId}-email-hint`}
          className='text-muted-foreground'
          defaultValue={defaultEmail}
        />
        <p id={`${fieldId}-email-hint`} className='text-muted-foreground text-xs'>
          Your sign-in address. It can&apos;t be changed here.
        </p>
      </div>

      <div className='grid gap-2'>
        <Label htmlFor={`${fieldId}-scheme`}>Color scheme</Label>
        <Select value={colorScheme} onValueChange={setColorScheme}>
          <SelectTrigger id={`${fieldId}-scheme`} className='w-full sm:w-64'>
            <SelectValue placeholder='Select a color scheme' />
          </SelectTrigger>
          <SelectContent>
            {COLOR_SCHEMES.map((scheme) => (
              <SelectItem key={scheme} value={scheme}>
                <SchemeSwatch scheme={scheme} />
                {COLOR_SCHEME_LABELS[scheme]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Button type='submit' disabled={isPending || !isDirty}>
          {isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
