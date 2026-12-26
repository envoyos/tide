/**
 * People queries: an account's smart lists and people found by name, page by page, a person's exchanges with an
 * account, and their latest posts. A change to people or a reconnect reads them again.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { SmartList } from "@envoyos/tide-domain/people/SmartLists"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { libraryReactivityKey, liveReactivityKey, peopleReactivityKey } from "../../../lib/api/reactivity.ts"
import { pagedList } from "../../../lib/paging.ts"

const PAGE_SIZE = 30

// A change to who stands where or waits, or a Done, changes who is on a list and what they said; a reconnect reads
// everything again.
const keys = [peopleReactivityKey, liveReactivityKey]

/**
 * An account's smart list, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const listPages = pagedList((
  { account, list }: { readonly account: AccountId; readonly list: SmartList },
  token
) =>
  TideApiClient.query("people", "list", {
    params: { list },
    query: { account, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

/**
 * How many people each of the account's smart lists holds: their tabs' counts. Keyed by account.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const listCountsAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("people", "counts", { query: { account }, reactivityKeys: keys })
)

/**
 * People found by name, handle, bio or tag, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const searchPages = pagedList((words: string, token) =>
  TideApiClient.query("people", "search", {
    query: { q: words, pageSize: PAGE_SIZE, ...token },
    reactivityKeys: keys
  })
)

/**
 * A person's exchanges with one account, both ways, newest first, page by page.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const historyPages = pagedList((
  { account, handle }: { readonly account: AccountId; readonly handle: string },
  token
) =>
  TideApiClient.query("people", "history", {
    params: { handle },
    query: { account, pageSize: 20, ...token },
    reactivityKeys: keys
  })
)

/**
 * A person's latest posts tide saw, up to six, newest first: the first is the one "Draft a reply" answers. Keyed by
 * handle.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const personPostsAtom = Atom.family((handle: string) =>
  TideApiClient.query("library", "search", {
    query: { author: handle, pageSize: 6 },
    reactivityKeys: [libraryReactivityKey, liveReactivityKey]
  })
)
