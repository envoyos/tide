/**
 * What the user did on X with one account, page by page: the timeline, sessions, reading, links, searches, videos.
 * @stability unstable
 * @since 0.0.1
 */
import type { ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { liveReactivityKey } from "../../../lib/api/reactivity.ts"
import { pageKey, pageOfKey, pagesFamily } from "../../../lib/paging.ts"

/**
 * A list's query, as its page keys hold it: the account, and the timeline's kinds or the reading list's dwell.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ActivityQuery {
  readonly account: AccountId
  readonly kinds?: ReadonlyArray<ActivityKind>
  readonly minDwell?: number
}

const PAGE_SIZE = 40
const keys = [liveReactivityKey]

const pageQuery = (key: string) => {
  const { query, token } = pageOfKey(key)

  return {
    ...(JSON.parse(query) as ActivityQuery),
    pageSize: PAGE_SIZE,
    ...(token === "" ? {} : { pageToken: token })
  }
}

const timelinePageAtom = Atom.family((key: string) =>
  TideApiClient.query("activity", "timeline", { query: pageQuery(key), reactivityKeys: keys })
)
const readingPageAtom = Atom.family((key: string) =>
  TideApiClient.query("activity", "reading", { query: pageQuery(key), reactivityKeys: keys })
)
const linksPageAtom = Atom.family((key: string) =>
  TideApiClient.query("activity", "links", { query: pageQuery(key), reactivityKeys: keys })
)
const searchesPageAtom = Atom.family((key: string) =>
  TideApiClient.query("activity", "searches", { query: pageQuery(key), reactivityKeys: keys })
)
const videosPageAtom = Atom.family((key: string) =>
  TideApiClient.query("activity", "videos", { query: pageQuery(key), reactivityKeys: keys })
)

/**
 * The timeline's pages, newest first, for `usePaged`. The page key's query is an `ActivityQuery` as JSON.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const timelinePages = { page: timelinePageAtom, pages: pagesFamily(timelinePageAtom) }

/**
 * The posts held on screen for at least the query's `minDwell` milliseconds, newest first, page by page for `usePaged`. The page key's query is an `ActivityQuery` as JSON.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const readingPages = { page: readingPageAtom, pages: pagesFamily(readingPageAtom) }

/**
 * The links opened from X, newest first, page by page for `usePaged`. The page key's query is an `ActivityQuery` as JSON.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const linksPages = { page: linksPageAtom, pages: pagesFamily(linksPageAtom) }

/**
 * The searches made on X, newest first, page by page for `usePaged`. The page key's query is an `ActivityQuery` as JSON.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const searchesPages = { page: searchesPageAtom, pages: pagesFamily(searchesPageAtom) }

/**
 * The videos watched on X, newest first, page by page for `usePaged`. The page key's query is an `ActivityQuery` as JSON.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const videosPages = { page: videosPageAtom, pages: pagesFamily(videosPageAtom) }

// Every session the server keeps, so the query stays the same while the timeline reaches further back: older
// sessions are its next pages, and the pages already read stay.
const SESSIONS_SINCE = DateTime.makeUnsafe(0)

const sessionsPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)
  const account = JSON.parse(query) as AccountId

  return TideApiClient.query("activity", "sessions", {
    query: {
      account,
      since: SESSIONS_SINCE,
      pageSize: 100,
      ...(token === "" ? {} : { pageToken: token })
    },
    reactivityKeys: keys
  })
})

/**
 * An account's sessions, newest first, page by page (the query is the account as JSON): the timeline groups by them.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const sessionPages = { page: sessionsPageAtom, pages: pagesFamily(sessionsPageAtom) }

/**
 * An account's latest sessions, newest first: the timeline's first page of them.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const sessionsAtom = (account: AccountId) => sessionsPageAtom(pageKey(JSON.stringify(account), ""))
