/**
 * Account atoms every screen reads: the accounts, their overviews and captured profiles, and which of them the screens
 * show.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountXProfile } from "@envoyos/tide-domain/accounts/Account"
import * as Effect from "effect/Effect"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

import { type AccountScope, accountsInScope, ALL_ACCOUNTS } from "../lib/accountScope.ts"
import { TideApiClient } from "../lib/api/client.ts"
import { accountsReactivityKey, liveReactivityKey } from "../lib/api/reactivity.ts"
import { retryable } from "../lib/retryable.ts"
import { duringRefresh, take } from "../lib/session/launch.ts"

/**
 * The user's active X accounts, oldest first. The first read takes the value the launch summary carried; later reads
 * ask Tide.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const accountsAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "accounts")

  return initial === undefined
    ? TideApiClient.use((client) => client.accounts.list({ query: {} }))
    : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([accountsReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

/**
 * Each active account with its followers (now and a week ago), last capture and last analytics.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const accountOverviewsAtom = TideApiClient.query("accounts", "overview", {
  reactivityKeys: [accountsReactivityKey, liveReactivityKey]
})

/**
 * Which accounts the screens show: every account, or the ones picked. Kept while the app is open.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const accountScopeAtom = Atom.make<AccountScope>(ALL_ACCOUNTS).pipe(Atom.keepAlive)

/**
 * The accounts the screens show now: every account, or the ones picked.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const scopedAccountsAtom = retryable((get) => {
  const scope = get(accountScopeAtom)

  return AsyncResult.map(get(accountsAtom), (accounts) => accountsInScope(accounts, scope))
})

const NO_PROFILES: ReadonlyMap<string, AccountXProfile | null> = new Map()

/**
 * Each account's captured X profile by its id; empty until the overviews load, so avatars fall back to initials.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const accountProfilesAtom = Atom.make((get): ReadonlyMap<string, AccountXProfile | null> => {
  const overviews = get(accountOverviewsAtom)

  return AsyncResult.isSuccess(overviews) ?
    new Map(overviews.value.map((overview) => [overview.account.id as string, overview.profile])) :
    NO_PROFILES
})
