/**
 * Accounts as the UI kit shows them, with each account's captured X profile.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { Account, AccountXProfile } from "@envoyos/tide-domain/accounts/Account"
import type { AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { useMemo } from "react"

import { accountProfilesAtom } from "../atoms/accounts.ts"

// An account as `@envoyos/tide-ui` shows it, with its captured X profile (image, name, check) once a capture showed it;
// without one, no image or name and no check.
const accountRefOf = (account: Account, profile: AccountXProfile | null = null): AccountRef => ({
  id: account.id,
  handle: account.handle,
  colour: account.colour,
  avatarUrl: profile?.avatarUrl ?? null,
  name: profile?.name ?? null,
  verified: profile?.verified ?? false
})

/**
 * Reads an account as `@envoyos/tide-ui` shows it, with its captured X image, name and check once the overviews hold
 * them.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useAccountRef(account: Account): AccountRef {
  const profile = useAtomValue(accountProfilesAtom).get(account.id) ?? null
  return useMemo(() => accountRefOf(account, profile), [account, profile])
}

/**
 * Reads every account's ref by its id, for lists that show several accounts.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useAccountRefs(accounts: ReadonlyArray<Account>): ReadonlyMap<string, AccountRef> {
  const profiles = useAtomValue(accountProfilesAtom)

  return useMemo(
    () =>
      new Map(
        accounts.map((account) => [account.id as string, accountRefOf(account, profiles.get(account.id) ?? null)])
      ),
    [accounts, profiles]
  )
}
