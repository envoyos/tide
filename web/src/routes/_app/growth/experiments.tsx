/**
 * The Growth Experiments page: the account's running and finished experiments.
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
import { experimentsAtom } from "../../../features/growth/atoms/experiments.ts"
import { PostsSearch } from "../../../features/growth/model/search.ts"
import { ExperimentsScreen } from "../../../features/growth/screens/ExperimentsScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Reads the account from the search, dropping params that don't decode. Before showing, it loads the chosen account (or
 * the first) and its experiments.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/experiments")({
  validateSearch: (search: Record<string, unknown>): PostsSearch =>
    Option.getOrElse(Schema.decodeUnknownOption(PostsSearch)(search), () => ({})),
  head: () => ({ meta: [{ title: pageTitle("Experiments") }] }),
  loaderDeps: ({ search }) => ({ account: search.account }),
  loader: ({ context, deps }) =>
    preload(context, [scopedAccountsAtom, settingsAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      const account = accounts.value.find((entry) => entry.id === deps.account) ?? accounts.value[0]
      if (account === undefined) return

      return preload(context, [experimentsAtom(account.id)])
    }),
  component: ExperimentsRoute
})

function ExperimentsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: PostsSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <ExperimentsScreen search={search} onSearch={onSearch} />
}
