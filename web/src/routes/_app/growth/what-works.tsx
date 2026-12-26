/**
 * The Growth What works page: results by tag and by source, and the best times to post.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useCallback } from "react"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { bestTimesAtom } from "../../../atoms/bestTimes.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { byTagAtom, sourcesAtom } from "../../../features/growth/atoms/whatWorks.ts"
import { WhatWorksSearch } from "../../../features/growth/model/search.ts"
import { WhatWorksScreen } from "../../../features/growth/screens/WhatWorksScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Reads the account and range from the search, each on its own: one that no longer reads is dropped, never an error
 * page. Before showing, it loads a verified account's results by tag and by source over 28 or 90 days, and its best
 * times.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/what-works")({
  // Each param is read on its own: one that no longer reads (an old link) is dropped, never an error page.
  validateSearch: (search: Record<string, unknown>): WhatWorksSearch => ({
    ...Option.getOrElse(Schema.decodeUnknownOption(WhatWorksSearch)({ account: search["account"] }), () => ({})),
    ...Option.getOrElse(Schema.decodeUnknownOption(WhatWorksSearch)({ days: search["days"] }), () => ({}))
  }),
  head: () => ({ meta: [{ title: pageTitle("What works") }] }),
  loaderDeps: ({ search }) => ({ account: search.account, days: search.days }),
  loader: ({ context, deps }) =>
    preload(context, [scopedAccountsAtom, settingsAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      const account = accounts.value.find((entry) => entry.id === deps.account) ?? accounts.value[0]
      if (account === undefined || account.verifiedAt === null) return

      const days = deps.days === 90 ? "90" : "28"

      return preload(context, [byTagAtom(account.id)(days), sourcesAtom(account.id)(days), bestTimesAtom(account.id)])
    }),
  component: WhatWorksRoute
})

function WhatWorksRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: WhatWorksSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <WhatWorksScreen search={search} onSearch={onSearch} />
}
