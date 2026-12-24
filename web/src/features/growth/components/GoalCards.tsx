/**
 * Overview's follower goals, one card per verified account in scope.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { goalAtom } from "../atoms/results.ts"
import { GoalCard } from "./GoalCard.tsx"

function AccountGoal({ account, named }: { readonly account: Account; readonly named: boolean }) {
  const goal = useAtomValue(goalAtom(account.id))
  const retry = useAtomRefresh(goalAtom(account.id))
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {named ? <p className="text-[13px] leading-5 font-medium text-fg-muted">@{account.handle}</p> : null}
      <GoalCard goal={goal} onRetry={retry} />
    </div>
  )
}

/**
 * The follower goal of each verified account shown, side by side; the handle is named once there are several.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function GoalCards({ picked }: { readonly picked: string | undefined }) {
  const accounts = useAtomValue(scopedAccountsAtom)
  if (!AsyncResult.isSuccess(accounts)) return null

  const verified = accounts.value.filter((account) => account.verifiedAt !== null && (!picked || account.id === picked))
  if (verified.length === 0) return null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
      {verified.map((account) => <AccountGoal key={account.id} account={account} named={verified.length > 1} />)}
    </div>
  )
}
