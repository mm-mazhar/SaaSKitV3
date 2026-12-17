// app/(dashboard)/_components/use-hover-menu.ts

'use client'

import * as React from 'react'
import { useSidebar } from '@/app/(dashboard)/_components/sidebar'

// Matches the sidebar's 300ms expand, so a menu never anchors to a trigger that is still growing.
const OPEN_DELAY_MS = 300
const CLOSE_DELAY_MS = 350

/**
 * Enter/exit motion for the sidebar's dropdown menus: slower than the 150ms default and on the
 * sidebar's ease-out curve, so a menu opened by hover settles in rather than snapping.
 * tw-animate-css reads `duration-*` / `ease-*`, so these drive both the open and close animation.
 */
export const HOVER_MENU_MOTION_CLASS = 'duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)]'

/**
 * Opens a sidebar dropdown when the mouse rests on its trigger, on the same devices where the
 * sidebar peeks on hover (desktop width, real mouse). Clicks, touch and keyboard work as before.
 *
 * - Waits for the sidebar to be expanded, so the menu never anchors to a trigger that is still
 *   growing out of icon mode.
 * - Leaving the trigger starts a short close timer that entering the menu cancels, so the pointer
 *   can travel into menus that open beside the sidebar.
 * - Clicking a hover-opened trigger pins the menu open instead of toggling it shut; menus opened
 *   by a click stay open until dismissed.
 *
 * Spread `menuProps` on `DropdownMenu`, `triggerProps` on `DropdownMenuTrigger` and
 * `contentProps` on `DropdownMenuContent`.
 */
export function useHoverMenu() {
  const { canPeek, isMobile, state } = useSidebar()
  const enabled = canPeek && !isMobile
  const [open, setOpen] = React.useState(false)
  const openedByHover = React.useRef(false)
  const openTimer = React.useRef<number | undefined>(undefined)
  const closeTimer = React.useRef<number | undefined>(undefined)

  const cancelOpen = React.useCallback(() => {
    window.clearTimeout(openTimer.current)
    openTimer.current = undefined
  }, [])

  const cancelClose = React.useCallback(() => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = undefined
  }, [])

  React.useEffect(
    () => () => {
      cancelOpen()
      cancelClose()
    },
    [cancelOpen, cancelClose]
  )

  const onOpenChange = (next: boolean) => {
    cancelOpen()
    cancelClose()
    openedByHover.current = false
    setOpen(next)
  }

  const scheduleOpen = (event: React.PointerEvent) => {
    if (!enabled || event.pointerType !== 'mouse') return
    cancelClose()
    if (open || state !== 'expanded' || openTimer.current !== undefined) return
    openTimer.current = window.setTimeout(() => {
      openTimer.current = undefined
      openedByHover.current = true
      setOpen(true)
    }, OPEN_DELAY_MS)
  }

  const scheduleClose = (event: React.PointerEvent) => {
    if (!enabled || event.pointerType !== 'mouse') return
    cancelOpen()
    if (!open || !openedByHover.current) return
    cancelClose()
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined
      openedByHover.current = false
      setOpen(false)
    }, CLOSE_DELAY_MS)
  }

  const onTriggerPointerDown = (event: React.PointerEvent) => {
    if (!open || !openedByHover.current) return
    // Radix toggles on pointerdown; preventing it keeps the hover-opened menu open, now pinned.
    event.preventDefault()
    openedByHover.current = false
    cancelClose()
  }

  return {
    // Hover menus must not be modal: a modal menu blocks pointer events outside it, so the
    // pointer could never be seen leaving it or returning to the trigger.
    menuProps: { open, onOpenChange, ...(enabled ? { modal: false } : {}) },
    triggerProps: {
      onPointerMove: scheduleOpen,
      onPointerLeave: scheduleClose,
      onPointerDown: onTriggerPointerDown,
    },
    contentProps: {
      onPointerEnter: cancelClose,
      onPointerLeave: scheduleClose,
    },
  }
}
