/**
 * Which accounts the screens show, and how picking an account changes it.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"

/**
 * Which accounts the screens show: the ones picked, or none picked for every account.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type AccountScope = ReadonlyArray<AccountId>

/**
 * Every account shown.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ALL_ACCOUNTS: AccountScope = []

/**
 * Switches `account` in or out of `scope`. Picking the last account not yet shown, or putting back the only one shown,
 * shows every account, so the picker never ends on nothing.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const toggleScope = (
  scope: AccountScope,
  account: AccountId,
  accounts: ReadonlyArray<AccountId>
): AccountScope => {
  const next = scope.includes(account) ? scope.filter((id) => id !== account) : [...scope, account]
  return next.length === 0 || accounts.every((id) => next.includes(id)) ? ALL_ACCOUNTS : next
}

/**
 * Picks the accounts `scope` shows, in the accounts' order; every account when none it names is still there.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const accountsInScope = <A extends { readonly id: AccountId }>(
  accounts: ReadonlyArray<A>,
  scope: AccountScope
): ReadonlyArray<A> => {
  const shown = accounts.filter((account) => scope.includes(account.id))
  return shown.length === 0 ? accounts : shown
}
