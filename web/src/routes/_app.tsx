/**
 * The signed-in frame: the app shell, the Ask sheet and the command palette's Settings links.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute, useLocation } from "@tanstack/react-router"
import { useState } from "react"

import { AskSheet } from "../features/ask/components/AskSheet.tsx"
import { homeWaitingAtom } from "../features/home/atoms/home.ts"
import { SettingsOrigin } from "../features/settings/model/origin.ts"
import { SETTINGS_SECTIONS } from "../features/settings/model/sections.ts"
import { AppShell } from "../features/shell/screens/AppShell.tsx"
import { StandaloneError } from "../features/shell/screens/RouteProblem.tsx"

// The palette's Settings group: each section, matched by what it holds too.
const LINKS = SETTINGS_SECTIONS.map((section) => ({
  to: section.to,
  label: section.label,
  keywords: section.description.toLowerCase().split(/[\s,]+/)
}))

/**
 * The signed-in frame around every screen. It renders in the browser only, because it needs the session cookie and the
 * live stream. Settings remembers the history entry it opened from, so closing it returns there. The frame's own
 * failure shows a standalone error page, since it can't sit inside itself.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app")({
  component: AppRoute,
  // The frame itself failed, so its error can't sit inside it.
  errorComponent: StandaloneError
})

const ASK = <AskSheet />

function AppRoute() {
  const index = useLocation({
    select: (location) => location.pathname.startsWith("/settings") ? null : location.state.__TSR_index
  })
  const [origin, setOrigin] = useState(index)
  if (index !== null && index !== origin) setOrigin(index)

  return (
    <SettingsOrigin value={origin}>
      <AppShell waitingCountAtom={homeWaitingAtom} links={LINKS} ask={ASK} />
    </SettingsOrigin>
  )
}
