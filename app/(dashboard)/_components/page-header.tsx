// app/(dashboard)/_components/page-header.tsx

import * as React from 'react'

interface DashboardPageHeaderProps {
  title: string
  description?: React.ReactNode
  /** Page-level actions, aligned to the title on wide screens and wrapped below it on narrow ones. */
  actions?: React.ReactNode
}

/** The page title block shared by dashboard pages: one `<h1>` in the product "Title" style. */
export function DashboardPageHeader({ title, description, actions }: DashboardPageHeaderProps) {
  return (
    <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-2'>
      <div className='grid gap-1'>
        <h1 className='text-2xl font-semibold tracking-tight'>{title}</h1>
        {description ? <p className='text-muted-foreground max-w-prose text-sm'>{description}</p> : null}
      </div>
      {actions ? <div className='flex items-center gap-2'>{actions}</div> : null}
    </div>
  )
}
