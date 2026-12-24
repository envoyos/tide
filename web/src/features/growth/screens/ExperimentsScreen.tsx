/**
 * Growth's Experiments screen.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { useCallback } from "react"

import { AccountTab } from "../components/AccountTab.tsx"
import { ExperimentsTab } from "../components/ExperimentsTab.tsx"
import type { PostsSearch } from "../model/search.ts"

/**
 * Experiments: what the agent is testing on one account, and what it found.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ExperimentsScreen(
  { search, onSearch }: { readonly search: PostsSearch; readonly onSearch: (search: PostsSearch) => void }
) {
  const pick = useCallback((account: AccountId) => onSearch({ account }), [onSearch])
  return (
    <AccountTab account={search.account} onAccount={pick} needsAnalytics={false}>
      {(account) => <ExperimentsTab key={account.id} account={account} />}
    </AccountTab>
  )
}
