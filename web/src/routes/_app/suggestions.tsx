/**
 * The Suggestions page: open suggestions, filtered and ordered.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { createFileRoute } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { useCallback } from "react"
import { useDocumentTitle } from "usehooks-ts"

import { scopedAccountsAtom } from "../../atoms/accounts.ts"
import { settingsAtom } from "../../atoms/settings.ts"
import { scopedOpenSuggestionsAtom } from "../../atoms/suggestions.ts"
import { homeWaitingAtom } from "../../features/home/atoms/home.ts"
import { HomeSearch } from "../../features/home/model/search.ts"
import { SuggestionsScreen } from "../../features/home/screens/SuggestionsScreen.tsx"
import { pageTitle } from "../../lib/documentHead.ts"
import { preload } from "../../lib/preload.ts"

/**
 * Reads the filter and order from the search, each on its own: one that no longer reads is dropped, never an error
 * page. Loads the scoped accounts, settings and open suggestions before showing. The tab's title carries the waiting
 * count the sidebar shows, and a filter change replaces the history entry.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/suggestions")({
  // Each param is read on its own: one that no longer reads (an old link) is dropped, never an error page.
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    ...Option.getOrElse(Schema.decodeUnknownOption(HomeSearch)({ show: search["show"] }), () => ({})),
    ...Option.getOrElse(Schema.decodeUnknownOption(HomeSearch)({ order: search["order"] }), () => ({}))
  }),
  head: ({ match }) => ({
    meta: [{ title: pageTitle("Suggestions", match.context.registry.get(homeWaitingAtom)) }]
  }),
  loader: ({ context }) =>
    preload(context, [
      scopedAccountsAtom,
      settingsAtom,
      scopedOpenSuggestionsAtom
    ]),
  component: SuggestionsRoute
})

// The tab's title keeps the count the sidebar shows. Filters replace the history entry, so Back leaves Suggestions.
function SuggestionsRoute() {
  useDocumentTitle(pageTitle("Suggestions", useAtomValue(homeWaitingAtom)))
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const change = useCallback((next: HomeSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <SuggestionsScreen search={search} onSearch={change} />
}
