/**
 * The Growth Posts page: the account's posts and their results.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useCallback } from "react"

import { scopedAccountsAtom } from "../../../../atoms/accounts.ts"
import { growthAtom, resultPostsAtom } from "../../../../atoms/results.ts"
import { settingsAtom } from "../../../../atoms/settings.ts"
import { patternsAtom, postedSuggestionsAtom } from "../../../../features/growth/atoms/results.ts"
import { PostsSearch } from "../../../../features/growth/model/search.ts"
import { PostsScreen } from "../../../../features/growth/screens/PostsScreen.tsx"
import { pageTitle } from "../../../../lib/documentHead.ts"
import { preload } from "../../../../lib/preload.ts"

/**
 * Reads the account from the search; params that don't decode leave the first account, never an error page. Before
 * showing, it loads a verified account's posts, posted suggestions, patterns and growth, so its cards land together. An
 * account change replaces the history entry.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth/posts/")({
  // Params that don't read (an old link) leave the first account, never an error page.
  validateSearch: (search: Record<string, unknown>): PostsSearch =>
    Option.getOrElse(Schema.decodeUnknownOption(PostsSearch)(search), () => ({})),
  head: () => ({ meta: [{ title: pageTitle("Posts") }] }),
  loaderDeps: ({ search }) => ({ account: search.account }),
  // The account's data is read before the screen shows, so its cards land together instead of one by one.
  loader: ({ context, deps }) =>
    preload(context, [scopedAccountsAtom, settingsAtom]).then(() => {
      const accounts = context.registry.get(scopedAccountsAtom)
      if (!AsyncResult.isSuccess(accounts)) return

      const account = accounts.value.find((entry) => entry.id === deps.account) ?? accounts.value[0]
      if (account === undefined || account.verifiedAt === null) return

      return preload(context, [
        resultPostsAtom(account.id),
        postedSuggestionsAtom(account.id),
        patternsAtom(account.id),
        growthAtom(account.id)
      ])
    }),
  component: PostsRoute
})

// Picking another account replaces the entry, so Back leaves Posts rather than stepping through accounts.
function PostsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearch = useCallback((next: PostsSearch) => void navigate({ search: next, replace: true }), [navigate])

  return <PostsScreen search={search} onSearch={onSearch} />
}
