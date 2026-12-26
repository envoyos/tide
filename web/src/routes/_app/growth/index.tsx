/**
 * The Growth overview page: every account's figures and goals.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useCallback } from "react"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { scopedGrowthAtom } from "../../../features/growth/atoms/growth.ts"
import { goalAtom } from "../../../features/growth/atoms/results.ts"
import { GrowthSearch } from "../../../features/growth/model/search.ts"
import { GrowthScreen } from "../../../features/growth/screens/GrowthScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Reads the account and range from the search; a range that no longer reads, as in an old link, falls back to 7 days
 * rather than an error page. Before showing, it loads the scoped growth and each verified account's goal, so every
 * figure lands together. A range change replaces the history entry.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/")({
  // A range that no longer reads (an old link) falls back to 7 days, never an error page.
  validateSearch: (search: Record<string, unknown>): GrowthSearch =>
    Option.getOrElse(
      Schema.decodeUnknownOption(GrowthSearch)({
        ...(typeof search["account"] === "string" ? { account: search["account"] } : {}),
        ...([30, 90].includes(Number(search["days"])) ? { days: Number(search["days"]) } : {})
      }),
      () => ({})
    ),
  head: () => ({ meta: [{ title: pageTitle("Growth") }] }),
  // Every figure lands together instead of one by one.
  loader: ({ context }) =>
    preload(context, [scopedAccountsAtom, settingsAtom, scopedGrowthAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      return preload(
        context,
        accounts.value.filter((account) => account.verifiedAt !== null).map((account) => goalAtom(account.id))
      )
    }),
  component: OverviewRoute
})

// Picking another range replaces the entry, so Back leaves Growth rather than stepping through ranges.
function OverviewRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const change = useCallback((next: GrowthSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <GrowthScreen search={search} onSearch={change} />
}
