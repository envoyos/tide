/**
 * What works for an account: its posts by tag and its suggestions by source, over 28 or 90 days.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId, XPostId } from "@envoyos/tide-domain/Ids"
import type { PostTagsInput } from "@envoyos/tide-domain/tags/Tags"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { liveReactivityKey, postTagsReactivityKey, suggestionsReactivityKey } from "../../../lib/api/reactivity.ts"

/**
 * The days What works reads: four weeks, or about three months.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type StatsDays = "28" | "90"

/**
 * The account's posts by tag over `days`, each group against its median.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const byTagAtom = Atom.family((account: AccountId) =>
  Atom.family((days: StatsDays) =>
    TideApiClient.query("results", "byTag", {
      query: { account, days },
      reactivityKeys: [postTagsReactivityKey, liveReactivityKey]
    })
  )
)

/**
 * The account's suggestions over `days`, by where they came from and their kind: made, posted, skipped, expired.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const sourcesAtom = Atom.family((account: AccountId) =>
  Atom.family((days: StatsDays) =>
    TideApiClient.query("results", "sources", {
      query: { account, days },
      reactivityKeys: [suggestionsReactivityKey, liveReactivityKey]
    })
  )
)

/**
 * Sets one of the account's own posts' tags as the owner's: the nightly tagger never changes them after. A fresh atom
 * for each save (`useIsolatedWrite`).
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const setPostTagsAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: { readonly id: XPostId; readonly tags: PostTagsInput }) {
      const client = yield* TideApiClient
      return yield* client.results.tags({ params: { id: input.id }, payload: input.tags })
    }),
    { reactivityKeys: [postTagsReactivityKey] }
  )
