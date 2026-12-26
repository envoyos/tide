/**
 * What the user did on X with one account, page by page: the timeline, sessions, reading, links, searches, videos.
 * @stability unstable
 * @since 0.0.1
 */
import type { ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"

import { TideApiClient } from "../../../lib/api/client.ts"
import { liveReactivityKey } from "../../../lib/api/reactivity.ts"
import { pagedList } from "../../../lib/paging.ts"

const PAGE_SIZE = 40
const keys = [liveReactivityKey]

interface OfAccount {
  readonly account: AccountId
}

/**
 * The timeline's pages, newest first, of every kind or only `kinds`.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const timelinePages = pagedList((query: OfAccount & { readonly kinds?: ReadonlyArray<ActivityKind> }, token) =>
  TideApiClient.query("activity", "timeline", {
    query: { ...query, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

/**
 * The posts held on screen for at least `minDwell` milliseconds, newest first, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const readingPages = pagedList((query: OfAccount & { readonly minDwell: number }, token) =>
  TideApiClient.query("activity", "reading", {
    query: { ...query, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

/**
 * The links opened from X, newest first, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const linksPages = pagedList((query: OfAccount, token) =>
  TideApiClient.query("activity", "links", { query: { ...query, pageSize: PAGE_SIZE, ...token }, reactivityKeys: keys })
)

/**
 * The searches made on X, newest first, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const searchesPages = pagedList((query: OfAccount, token) =>
  TideApiClient.query("activity", "searches", {
    query: { ...query, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

/**
 * The videos watched on X, newest first, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const videosPages = pagedList((query: OfAccount, token) =>
  TideApiClient.query("activity", "videos", {
    query: { ...query, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

// Every session the server keeps, so the query stays the same while the timeline reaches further back: older
// sessions are its next pages, and the pages already read stay.
const SESSIONS_SINCE = DateTime.makeUnsafe(0)

/**
 * An account's sessions, newest first, page by page: the timeline groups by them.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const sessionPages = pagedList((account: AccountId, token) =>
  TideApiClient.query("activity", "sessions", {
    query: { account, since: SESSIONS_SINCE, pageSize: 100, ...token },
    reactivityKeys: keys
  })
)
