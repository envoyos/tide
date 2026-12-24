/**
 * Accounts as the UI kit shows them.
 * @stability unstable
 * @since 0.0.1
 */
import type { Account, AccountXProfile } from "@envoyos/tide-domain/accounts/Account"
import type { AccountRef } from "@envoyos/tide-ui/tide/account-avatar"

/**
 * Builds an account as `@envoyos/tide-ui` shows it, with its captured X profile (image, name, check) once a capture
 * showed it; without one, no image or name and no check.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const accountRefOf = (account: Account, profile: AccountXProfile | null = null): AccountRef => ({
  id: account.id,
  handle: account.handle,
  colour: account.colour,
  avatarUrl: profile?.avatarUrl ?? null,
  name: profile?.name ?? null,
  verified: profile?.verified ?? false
})
