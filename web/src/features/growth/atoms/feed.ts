/**
 * The feed's data, per account: its For You mix over a window, the trends it saw today, who X suggested it follow and
 * how focused its own posts are.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { liveReactivityKey } from "../../../lib/api/reactivity.ts"
import type { MixWindow } from "../model/mix.ts"

const LIVE = [liveReactivityKey]

/**
 * An account's For You mix over `days` (`account:days`).
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const mixAtom = Atom.family((key: `${AccountId}:${MixWindow}`) => {
  const [account, days] = key.split(":") as [AccountId, string]
  return TideApiClient.query("feeds", "mix", { query: { account, days: Number(days) }, reactivityKeys: LIVE })
})

/**
 * The trends an account saw over the past day.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const trendsAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("feeds", "trends", { query: { account, days: 1 }, reactivityKeys: LIVE })
)

/**
 * The people X recommended to an account over 30 days.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const recommendationsAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("feeds", "recommendations", { query: { account }, reactivityKeys: LIVE })
)

/**
 * How focused the account's latest originals are.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const nicheAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("feeds", "niche", { query: { account }, reactivityKeys: LIVE })
)

/**
 * Everything the feed reads of one account over `days`, for the route to read before it shows.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const accountFeedAtoms = (account: AccountId, days: MixWindow) => [
  mixAtom(`${account}:${days}`),
  trendsAtom(account),
  recommendationsAtom(account),
  nicheAtom(account)
]
