// The library: posts found by search, page by page; a post in full with its thread; the posts the user saved.
import type { AccountId, XPostId } from "@envoyos/tide-domain/Ids"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import { TideApiClient } from "../../../lib/api/client.ts"
import { libraryReactivityKey, liveReactivityKey } from "../../../lib/api/reactivity.ts"
import { pageOfKey, pagesFamily } from "../../../lib/paging.ts"
import { type LibrarySearch, searchQuery } from "../model/search.ts"

/** A search's page key query: the URL's search and the accounts the sidebar shows, when it shows some, not all. */
export interface SearchKey {
  readonly search: LibrarySearch
  readonly scoped?: ReadonlyArray<AccountId>
}

const PAGE_SIZE = 25
// A parsed capture adds posts and sightings; a reconnect reads everything again.
const keys = [libraryReactivityKey, liveReactivityKey]

// Each read dates "past day" and the rest from when it runs: a query fixed when the atom was made would keep
// yesterday's cutoff through every refetch of a tab left open.
const searchPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)
  const { search, scoped } = JSON.parse(query) as SearchKey
  return TideApiClient.runtime.atom(
    TideApiClient.use((client) =>
      Effect.flatMap(Clock.currentTimeMillis, (now) =>
        client.library.search({
          query: {
            ...searchQuery(search, now, scoped),
            pageSize: PAGE_SIZE,
            ...(token === "" ? {} : { pageToken: token })
          }
        }))
    )
  ).pipe(TideApiClient.runtime.factory.withReactivity(keys))
})

/** The search's page atom and its pages read together, for `usePaged`. */
export const searchPages = { page: searchPageAtom, pages: pagesFamily(searchPageAtom) }

const savedPageAtom = Atom.family((key: string) => {
  const { token } = pageOfKey(key)
  return TideApiClient.query("library", "saved", {
    query: { pageSize: PAGE_SIZE, ...(token === "" ? {} : { pageToken: token }) },
    reactivityKeys: keys
  })
})

/** The saved posts, for `usePaged`. */
export const savedPages = { page: savedPageAtom, pages: pagesFamily(savedPageAtom) }

/** A post in full: its counts over time, sightings, the accounts' states and its growth. */
export const postAtom = Atom.family((id: XPostId) =>
  TideApiClient.query("library", "get", { params: { id }, reactivityKeys: keys })
)

/** The conversation a post is in, oldest first. */
export const threadAtom = Atom.family((id: XPostId) =>
  TideApiClient.query("library", "thread", { params: { id }, reactivityKeys: keys })
)
