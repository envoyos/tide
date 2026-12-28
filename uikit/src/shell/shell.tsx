import { type MouseEvent, useEffect, useRef } from "react"

import { Link, Outlet, useRouterState } from "@tanstack/react-router"

import { HapticsProvider } from "@envoyos/tide-ui/haptics"
import { MenuIcon } from "@envoyos/tide-ui/icons"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@envoyos/tide-ui/sidebar"
import { Toaster } from "@envoyos/tide-ui/toaster"
import { MotionConfig } from "motion/react"

import { Logo } from "./logo.tsx"
import { KitSidebar } from "./sidebar.tsx"

const CONTENT = "content"

// The artifact build routes on the hash, so following `#content` would read it as a route. Focus the target instead.
function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
  document.getElementById(CONTENT)?.focus()
}

/**
 * Moves focus to the new page's heading after a client-side navigation, so keyboard and screen-reader users start at
 * the page they opened instead of at the top of the sidebar. The first load keeps the browser's own focus.
 */
function useFocusOnNavigate() {
  // The resolved location, not the pending one: it changes once the new page has rendered.
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname })
  const previous = useRef(pathname)

  useEffect(() => {
    const from = previous.current
    previous.current = pathname
    if (from === undefined || from === pathname) return
    const content = document.getElementById(CONTENT)
    const target = content?.querySelector<HTMLElement>("h1[tabindex]") ?? content
    target?.focus({ preventScroll: true })
  }, [pathname])
}

export function Shell() {
  useFocusOnNavigate()
  return (
    <MotionConfig reducedMotion="user">
      <HapticsProvider>
        <a
          href={`#${CONTENT}`}
          onClick={skipToContent}
          className="fixed top-2 left-2 z-50 -translate-y-16 rounded-lg bg-bg px-3 py-2 text-sm font-medium text-fg shadow-raised focus-ring focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        <SidebarProvider storageKey="tide-uikit-sidebar">
          <KitSidebar />
          <SidebarInset id={CONTENT} tabIndex={-1} className="outline-none">
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-bg/85 ps-4 pe-2 shadow-[inset_0_-1px_0_var(--color-hairline)] backdrop-blur-xl md:hidden">
              <Link to="/" className="rounded-md focus-ring" aria-label="tide UI home">
                <Logo />
              </Link>
              <SidebarTrigger size="icon" aria-label="Open navigation">
                <MenuIcon aria-hidden="true" />
              </SidebarTrigger>
            </header>
            <Outlet />
          </SidebarInset>
          <Toaster />
        </SidebarProvider>
      </HapticsProvider>
    </MotionConfig>
  )
}
