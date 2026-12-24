/**
 * How each account's own posts did, as Results and Growth both read it.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey } from "../lib/api/reactivity.ts"

const LIVE = [liveReactivityKey]

/**
 * The account's posts, newest first, the first 100, with their latest analytics and 24 and 72 hour checkpoints.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const resultPostsAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("results", "posts", { query: { account, pageSize: 100 }, reactivityKeys: LIVE })
)

/**
 * The account's audience over 28 days: activity by hour of the week, its best times, who they are.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const audienceAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("results", "audience", { query: { account }, reactivityKeys: LIVE })
)

/**
 * The account's followers day by day over 90 days, and its posts that brought the most follows.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const growthAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("results", "growth", { query: { account, days: 90 }, reactivityKeys: LIVE })
)
