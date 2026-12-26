/**
 * The Calendar page: scheduled posts and drafts by week or month.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import { useCallback } from "react"

import { scopedAccountsAtom } from "../../atoms/accounts.ts"
import { settingsAtom } from "../../atoms/settings.ts"
import { type CalendarSearch, calendarSearch } from "../../features/calendar/model/calendar.ts"
import { CalendarScreen } from "../../features/calendar/screens/CalendarScreen.tsx"
import { pageTitle } from "../../lib/documentHead.ts"
import { preload } from "../../lib/preload.ts"

/**
 * Validates the period and view in the search, and loads the scoped accounts and settings before showing. Moving
 * between weeks or views replaces the history entry, so Back leaves the calendar.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/calendar")({
  validateSearch: calendarSearch,
  head: () => ({ meta: [{ title: pageTitle("Calendar") }] }),
  loader: ({ context }) => preload(context, [scopedAccountsAtom, settingsAtom]),
  component: CalendarRoute
})

// Moving between weeks or views replaces the entry: the back button leaves the calendar instead of stepping weeks.
function CalendarRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: CalendarSearch) => navigate({ search: next, replace: true }), [navigate])

  return <CalendarScreen search={search} onSearch={onSearch} />
}
