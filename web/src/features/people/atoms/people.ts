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
import { pageKey, pageOfKey, pagesFamily } from "../../../lib/paging.ts"

const PAGE_SIZE = 30

// A change to who stands where or waits, or a Done, changes who is on a list and what they said; a reconnect reads
// everything again.
const keys = [peopleReactivityKey, liveReactivityKey]

const tokenOf = (token: string) => token === "" ? {} : { pageToken: token }

const listPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)
  const { account, list } = JSON.parse(query) as { readonly account: AccountId; readonly list: SmartList }

  return TideApiClient.query("people", "list", {
    params: { list },
    query: { account, pageSize: PAGE_SIZE, ...tokenOf(token) },
    reactivityKeys: keys
  })
})

/**
 * Smart list's page atom and its pages read together, for `usePaged`. Its query key comes from `listQuery`.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const listPages = { page: listPageAtom, pages: pagesFamily(listPageAtom) }

/**
 * Builds a list's query key, for `usePaged` and for its first page's count. The same account and list always give the
 * same key.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const listQuery = (account: AccountId, list: SmartList): string => JSON.stringify({ account, list })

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
 * Reads a list's first page, the same atom `listPages` holds for that list.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const listFirstPageAtom = (account: AccountId, list: SmartList) =>
  listPageAtom(pageKey(listQuery(account, list), ""))

const searchPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)

  return TideApiClient.query("people", "search", {
    query: { q: query, pageSize: PAGE_SIZE, ...tokenOf(token) },
    reactivityKeys: keys
  })
})

/**
 * People found by name, handle, bio or tag, for `usePaged`. The query is the words.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const searchPages = { page: searchPageAtom, pages: pagesFamily(searchPageAtom) }

const historyPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)
  const { handle, account } = JSON.parse(query) as { readonly handle: string; readonly account: AccountId }

  return TideApiClient.query("people", "history", {
    params: { handle },
    query: { account, pageSize: 20, ...tokenOf(token) },
    reactivityKeys: keys
  })
})

/**
 * A person's exchanges with one account, both ways, newest first, for `usePaged`. The query is `JSON.stringify({
 * handle, account })`, in that order, so every caller shares one atom.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const historyPages = { page: historyPageAtom, pages: pagesFamily(historyPageAtom) }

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
