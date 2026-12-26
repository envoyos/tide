/**
 * A draft's reviews. A new link's URL comes back once, so nothing here outlives the dialog that asks for it.
 * @stability unstable
 * @since 0.1.0
 */
import type { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import type { Approval, ReviewId } from "@envoyos/tide-domain/review/Review"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import { reviewsReactivityKey } from "../../../lib/api/reactivity.ts"
import { previewImage } from "../model/previewImage.ts"

/**
 * Builds an atom of a draft's approved copies and what reviewers said. Make a fresh one each time the dialog opens: a
 * kept one would show it without the comments left since.
 * @stability unstable
 * @category queries
 * @since 0.1.0
 */
export const reviewsAtom = (suggestion: SuggestionId) =>
  TideApiClient.runtime.atom(Effect.gen(function*() {
    const client = yield* TideApiClient
    return yield* client.reviews.list({ params: { suggestion } })
  })).pipe(Atom.setIdleTTL(0), TideApiClient.runtime.factory.withReactivity([reviewsReactivityKey]))

/**
 * One of the draft's images, drawn as the JPEG the owner approves. Closing the dialog cancels it.
 * @stability unstable
 * @category queries
 * @since 0.1.0
 */
export const reviewImageAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(params: { readonly suggestion: SuggestionId; readonly media: MediaId }) {
    const client = yield* TideApiClient
    return yield* previewImage(yield* client.reviews.image({ params }))
  })
).pipe(Atom.setIdleTTL(0))

/**
 * Builds an atom that approves a copy and answers with its link, the only time the URL is known. Make a fresh one for
 * each approval (`useIsolatedWrite`), so closing the dialog doesn't stop one already sent.
 * @stability unstable
 * @category mutations
 * @since 0.1.0
 */
export const publishReviewAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: {
      readonly suggestion: SuggestionId
      readonly approval: typeof Approval.Type
    }) {
      const client = yield* TideApiClient
      return yield* client.reviews.publish({ params: { suggestion: input.suggestion }, payload: input.approval })
    }),
    { reactivityKeys: [reviewsReactivityKey] }
  ).pipe(Atom.setIdleTTL(0))

/**
 * Builds an atom that revokes a link and its copy. Make a fresh one for each (`useIsolatedWrite`).
 * @stability unstable
 * @category mutations
 * @since 0.1.0
 */
export const revokeReviewAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(params: {
      readonly suggestion: SuggestionId
      readonly id: ReviewId
      readonly share: string
    }) {
      const client = yield* TideApiClient
      yield* client.reviews.revoke({ params })
    }),
    { reactivityKeys: [reviewsReactivityKey] }
  )
