/**
 * Growth's Health screen.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { useCallback } from "react"

import { AccountTab } from "../components/AccountTab.tsx"
import { HealthTab } from "../components/HealthTab.tsx"
import type { PostsSearch } from "../model/search.ts"

/**
 * Health: how one account has been doing over four weeks, and what tide flagged.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function HealthScreen(
  { search, onSearch }: { readonly search: PostsSearch; readonly onSearch: (search: PostsSearch) => void }
) {
  const pick = useCallback((account: AccountId) => onSearch({ account }), [onSearch])
  return (
    <AccountTab account={search.account} onAccount={pick} needsAnalytics={false}>
      {(account) => <HealthTab key={account.id} account={account} />}
    </AccountTab>
  )
}
