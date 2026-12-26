/**
 * The Growth Niche page: what the account's niche posts, over a window.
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
import { accountFeedAtoms } from "../../../features/growth/atoms/feed.ts"
import { MIX_WINDOWS } from "../../../features/growth/model/mix.ts"
import { NicheSearch } from "../../../features/growth/model/search.ts"
import { NicheScreen } from "../../../features/growth/screens/NicheScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Reads the account and window from the search, dropping params that don't decode. Before showing, it loads the chosen
 * account's (or the first's) feed for the window, 7 days unless a known window is picked, so its cards land together. A
 * change replaces the history entry.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/niche")({
  validateSearch: (search: Record<string, unknown>): NicheSearch =>
    Option.getOrElse(Schema.decodeUnknownOption(NicheSearch)(search), () => ({})),
  head: () => ({ meta: [{ title: pageTitle("Niche") }] }),
  loaderDeps: ({ search }) => ({ account: search.account, days: search.days }),
  // The account's data is read before the screen shows, so its cards land together instead of one by one.
  loader: ({ context, deps }) =>
    preload(context, [scopedAccountsAtom, settingsAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      const account = accounts.value.find((entry) => entry.id === deps.account) ?? accounts.value[0]
      const days = MIX_WINDOWS.find((window) => window.days === deps.days)?.days ?? 7
      if (account === undefined) return

      return preload(context, accountFeedAtoms(account.id, days))
    }),
  component: NicheRoute
})

// Picking another account or window replaces the entry, so Back leaves Niche rather than stepping through them.
function NicheRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: NicheSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <NicheScreen search={search} onSearch={onSearch} />
}
