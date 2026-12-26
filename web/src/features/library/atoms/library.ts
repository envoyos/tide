/**
 * The library: posts found by search, page by page; a post in full with its thread; the posts the user saved.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId, XPostId } from "@envoyos/tide-domain/Ids"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { libraryReactivityKey, liveReactivityKey } from "../../../lib/api/reactivity.ts"
import { pagedList } from "../../../lib/paging.ts"
import { type LibrarySearch, searchQuery } from "../model/search.ts"

const PAGE_SIZE = 25
// A parsed capture adds posts and sightings; a reconnect reads everything again.
const keys = [libraryReactivityKey, liveReactivityKey]

/**
 * The posts a search finds, page by page: the URL's search, and the accounts the sidebar shows when it shows some, not
 * all. Each read dates the `since` filter from when it runs, so a tab left open never keeps an old cutoff.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const searchPages = pagedList((
  { scoped, search }: { readonly search: LibrarySearch; readonly scoped?: ReadonlyArray<AccountId> },
  token
) =>
  TideApiClient.runtime.atom(
    TideApiClient.use((client) =>
      Effect.flatMap(
        Clock.currentTimeMillis,
        (now) =>
          client.library.search({ query: { ...searchQuery(search, now, scoped), pageSize: PAGE_SIZE, ...token } })
      )
    )
  ).pipe(TideApiClient.runtime.factory.withReactivity(keys))
)

/**
 * The saved posts, page by page: one list, so its query is `null`.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const savedPages = pagedList((_: null, token) =>
  TideApiClient.query("library", "saved", { query: { pageSize: PAGE_SIZE, ...token }, reactivityKeys: keys })
)

/**
 * A post in full: its counts over time, sightings, the accounts' states and its growth.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const postAtom = Atom.family((id: XPostId) =>
  TideApiClient.query("library", "get", { params: { id }, reactivityKeys: keys })
)

/**
 * The conversation a post is in, oldest first.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const threadAtom = Atom.family((id: XPostId) =>
  TideApiClient.query("library", "thread", { params: { id }, reactivityKeys: keys })
)
