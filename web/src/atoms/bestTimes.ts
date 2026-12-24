/**
 * The best times to post, per account: the hours of the week from its own posts and its audience. The schedule dialog's
 * slots and shading, the Calendar's shading and Growth's heatmap all read them.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { BestTimesGrid } from "@envoyos/tide-domain/results/BestTimes"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey } from "../lib/api/reactivity.ts"
import { scopedAccountsAtom } from "./accounts.ts"

/**
 * The account's best times grid: 168 hours of the week in the user's time zone, and what it was made from. Keyed by
 * account id.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const bestTimesAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("results", "bestTimes", { query: { account }, reactivityKeys: [liveReactivityKey] })
)

const NO_GRIDS: ReadonlyMap<string, BestTimesGrid> = new Map()

/**
 * The grids of the accounts shown that have loaded, by account id: one still loading or failed shades nothing.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const scopedBestTimesAtom = Atom.make((get): ReadonlyMap<string, BestTimesGrid> => {
  const accounts = get(scopedAccountsAtom)
  if (!AsyncResult.isSuccess(accounts)) return NO_GRIDS

  return new Map(accounts.value.flatMap((account) => {
    const grid = get(bestTimesAtom(account.id))
    return AsyncResult.isSuccess(grid) ? [[account.id as string, grid.value] as const] : []
  }))
})
