/**
 * The Growth Audience page: followers, closest accounts and new followers.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useCallback } from "react"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { audienceAtom } from "../../../atoms/results.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { closestAtom, newFollowersAtom } from "../../../features/growth/atoms/results.ts"
import { PostsSearch } from "../../../features/growth/model/search.ts"
import { AudienceScreen } from "../../../features/growth/screens/AudienceScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Reads the account from the search, dropping params that don't decode. Before showing, it loads the chosen account (or
 * the first) and, when that account is verified, its audience, closest accounts and new followers, so the cards land
 * together.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/audience")({
  validateSearch: (search: Record<string, unknown>): PostsSearch =>
    Option.getOrElse(Schema.decodeUnknownOption(PostsSearch)(search), () => ({})),
  head: () => ({ meta: [{ title: pageTitle("Audience") }] }),
  loaderDeps: ({ search }) => ({ account: search.account }),
  loader: ({ context, deps }) =>
    preload(context, [scopedAccountsAtom, settingsAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      const account = accounts.value.find((entry) => entry.id === deps.account) ?? accounts.value[0]
      if (account === undefined || account.verifiedAt === null) return

      return preload(context, [audienceAtom(account.id), closestAtom(account.id), newFollowersAtom(account.id)])
    }),
  component: AudienceRoute
})

function AudienceRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: PostsSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <AudienceScreen search={search} onSearch={onSearch} />
}
