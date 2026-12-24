/**
 * The library page: every post the owner's accounts saw, searched and filtered from the URL.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import { Button } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { LibraryIcon, SearchIcon } from "lucide-react"
import { useCallback, useMemo } from "react"

import { accountsAtom, accountScopeAtom } from "../../../atoms/accounts.ts"
import { CaptureSetup } from "../../../components/CaptureSetup.tsx"
import { usePaged } from "../../../hooks/usePaged.ts"
import { type AccountScope, accountsInScope } from "../../../lib/accountScope.ts"
import { type SearchKey, searchPages } from "../atoms/library.ts"
import { LibraryLayout } from "../components/LibraryLayout.tsx"
import { LibraryToolbar } from "../components/LibraryToolbar.tsx"
import { PostResults, POSTS_LOADING } from "../components/PostResults.tsx"
import { type LibrarySearch, scopedSearch, withSearch } from "../model/search.ts"

const GLASS = <SearchIcon />
const CARD = <LibraryIcon />

const NO_ACCOUNTS: ReadonlyArray<Account> = []

const cardOf = (card: PostCard) => card

/**
 * The library: every post the user's accounts saw, searched by words and filtered by account, author, time, media,
 * likes, what the user did and where X showed it, all from the URL; newest first, or by relevance with words. With
 * some accounts picked in the sidebar, only posts they saw.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function LibraryScreen({
  search,
  onSearch
}: {
  readonly search: LibrarySearch
  readonly onSearch: (search: LibrarySearch) => void
}) {
  const accounts = useAtomValue(accountsAtom)
  const scope = useAtomValue(accountScopeAtom)
  const retryAccounts = useAtomRefresh(accountsAtom)
  const change = useCallback(
    (next: Parameters<typeof withSearch>[1]) => onSearch(withSearch(search, next)),
    [onSearch, search]
  )

  // The lists and the search stay in place; the problem sits where the posts would.
  if (AsyncResult.isFailure(accounts)) {
    return (
      <LibraryLayout>
        <LibraryToolbar search={search} accounts={NO_ACCOUNTS} empty={false} onChange={change} />
        <LoadProblem onRetry={retryAccounts}>Couldn't load your library.</LoadProblem>
      </LibraryLayout>
    )
  }
  if (!AsyncResult.isSuccess(accounts)) return <LibraryLayout>{POSTS_LOADING}</LibraryLayout>

  return <LibraryResults search={search} onSearch={onSearch} accounts={accounts.value} scope={scope} />
}

function LibraryResults({
  search,
  onSearch,
  accounts,
  scope
}: {
  readonly search: LibrarySearch
  readonly onSearch: (search: LibrarySearch) => void
  readonly accounts: ReadonlyArray<Account>
  readonly scope: AccountScope
}) {
  // The sidebar's picks among the active accounts: an archived pick falls back to every account, as the picker shows.
  const shown = useMemo(() => accountsInScope(accounts, scope), [accounts, scope])
  const scoped = useMemo(
    () => shown.length < accounts.length ? shown.map((account) => account.id) : undefined,
    [accounts.length, shown]
  )
  const kept = useMemo(() => scopedSearch(search, scoped), [search, scoped])

  const key: SearchKey = scoped === undefined ? { search: kept } : { search: kept, scoped }
  const list = usePaged(searchPages.pages, searchPages.page, JSON.stringify(key))
  const change = useCallback(
    (next: Parameters<typeof withSearch>[1]) => onSearch(withSearch(kept, next)),
    [onSearch, kept]
  )
  const clear = useCallback(() => onSearch({}), [onSearch])
  const showAll = useMemo(() => <Button variant="secondary" onClick={clear}>Clear the search</Button>, [clear])
  const searching = Object.keys(kept).length > 0

  const body = list.failed ?
    <LoadProblem onRetry={list.retry}>Couldn't load your library.</LoadProblem> :
    list.items === undefined ?
    POSTS_LOADING :
    list.items.length === 0 ?
    searching ?
      <Empty icon={GLASS} title="No posts match" actions={showAll} /> :
      (
        <Empty
          icon={CARD}
          title="Your library is empty"
          actions={<CaptureSetup />}
          description="Browse X with the extension to start collecting posts."
        />
      ) :
    <PostResults list={list} items={list.items} cardOf={cardOf} label="Posts" />

  return (
    <LibraryLayout>
      <LibraryToolbar
        search={kept}
        accounts={shown}
        empty={!searching && list.items?.length === 0}
        onChange={change}
      />
      {body}
    </LibraryLayout>
  )
}
