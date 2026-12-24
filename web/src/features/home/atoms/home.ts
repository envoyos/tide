/**
 * Home's reads: each account's suggestion summary, the waiting count across accounts, and what closed lately.
 * @stability unstable
 * @since 0.0.1
 */
import type { SuggestionSummary } from "@envoyos/tide-domain/api/SuggestionsApi"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

import { accountsAtom, scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { TideApiClient } from "../../../lib/api/client.ts"
import { liveReactivityKey, suggestionsReactivityKey } from "../../../lib/api/reactivity.ts"
import { retryable } from "../../../lib/retryable.ts"

/**
 * What Home shows of an account's open suggestions: how many wait for review, the next one, the next scheduled.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const suggestionSummaryAtom = Atom.family((account: AccountId) =>
  TideApiClient.query("suggestions", "summary", {
    query: { account },
    reactivityKeys: [suggestionsReactivityKey, liveReactivityKey]
  })
)

/**
 * The summaries of the accounts shown, keyed by account. A failure of any one account's summary fails the whole read.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const scopedSummariesAtom = retryable((get) =>
  AsyncResult.flatMap(get(scopedAccountsAtom), (accounts) =>
    AsyncResult.map(
      AsyncResult.all(accounts.map((account) => get(suggestionSummaryAtom(account.id)))),
      (summaries): ReadonlyMap<AccountId, SuggestionSummary> =>
        new Map(summaries.map((summary, index) => [accounts[index]!.id, summary]))
    ))
)

/**
 * The Suggestions badge and document title count the suggestions waiting for review across all accounts. `undefined`
 * until every account's summary has loaded.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const homeWaitingAtom = Atom.make((get): number | undefined => {
  const accounts = get(accountsAtom)
  if (!AsyncResult.isSuccess(accounts)) return undefined

  let waiting = 0
  for (const account of accounts.value) {
    const summary = get(suggestionSummaryAtom(account.id))
    if (!AsyncResult.isSuccess(summary)) return undefined

    waiting += summary.value.review
  }

  return waiting
})

const closedFamily = Atom.family((key: string) => {
  const [account, since] = key.split("|") as [AccountId, string]

  return TideApiClient.query("suggestions", "list", {
    query: { account, status: ["posted", "skipped", "expired"], since: DateTime.makeUnsafe(since), pageSize: 50 },
    reactivityKeys: [suggestionsReactivityKey, liveReactivityKey]
  })
})

/**
 * The suggestions of the accounts shown that closed (posted, skipped or expired) since `since`, newest change first,
 * the first page of each account's; `more` when any account closed more than its page holds.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const scopedClosedAtom = Atom.family((since: string) =>
  Atom.make((get) =>
    AsyncResult.flatMap(get(scopedAccountsAtom), (accounts) =>
      AsyncResult.map(
        AsyncResult.all(accounts.map((account) => get(closedFamily(`${account.id}|${since}`)))),
        (pages): { readonly items: ReadonlyArray<Suggestion>; readonly more: boolean } => ({
          items: pages.flatMap((page) => page.items).toSorted((a, b) =>
            b.updatedAt.epochMilliseconds - a.updatedAt.epochMilliseconds
          ),
          more: pages.some((page) => page.nextPageToken !== null)
        })
      ))
  )
)
