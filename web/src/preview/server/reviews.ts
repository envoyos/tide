/**
 * The mock API's draft reviews: the owner's list of approved copies and their comments, an image read for the browser
 * to prepare, an approval behind a new share link, and a link revoked. The same rules and refusals as
 * `server/src/modules/review`.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApi } from "@envoyos/tide-domain/Api"
import { Conflict, InvalidRequest, NotFound, ReviewsOff } from "@envoyos/tide-domain/Errors"
import type { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import { Inventory, ReviewId, ReviewLink, reviewText } from "@envoyos/tide-domain/review/Review"
import { mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft, isOpen } from "@envoyos/tide-domain/suggestions/Lifecycle"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as HttpServerResponse from "effect/http/HttpServerResponse"

import { readBlob } from "../blobs.ts"
import { findSuggestion } from "../world/moves.ts"
import { approveReview, REVIEW_LIMIT, reviewUrl, withdrawReview } from "../world/reviews.ts"
import type { World } from "../world/World.ts"
import { Preview } from "./Preview.ts"

const DAY = 86_400_000

/** The draft a review is of, while it can still be shared: open, not expired, on an account not archived. */
const sharable = Effect.fnUntraced(function*(world: World, id: SuggestionId, now: number) {
  const suggestion = findSuggestion(world, id)?.record.suggestion
  const account = world.accounts.find((record) => record.account.id === suggestion?.accountId)?.account

  if (
    suggestion === undefined || !isOpen(suggestion.status) || suggestion.expiresAt.epochMilliseconds <= now ||
    account === undefined || account.archivedAt !== null
  ) return yield* new NotFound({ resource: "suggestion", id })

  return suggestion
})

/** The owner's active copies of a draft, newest last. */
const activeOf = (world: World, suggestion: SuggestionId, now: number) =>
  world.reviews.filter((review) => review.suggestionId === suggestion && review.expiresAt > now)

const missingImage = (id: MediaId) => new NotFound({ resource: "media", id })

/**
 * The reviews group's handlers. Sharing turned off in the panel refuses images and approvals, as on a server without
 * `TIDE_DRAFT_REVIEWS`.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const ReviewsGroupLive = HttpApiBuilder.group(
  TideApi,
  "reviews",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    const whileOn = Effect.suspend(() =>
      preview.settings.reviewsOff ? Effect.fail(new ReviewsOff({ reason: "disabled" })) : Effect.void
    )

    return handlers.handleAll({
      list: ({ params }) =>
        Effect.sync(() => {
          const active = activeOf(preview.world, params.suggestion, Date.now())

          return Inventory.make({
            enabled: !preview.settings.reviewsOff,
            remaining: REVIEW_LIMIT - active.length,
            reviews: active.map((review) => ({
              id: ReviewId.make(review.id),
              share: review.share,
              expiresAt: DateTime.makeUnsafe(review.expiresAt),
              excerpt: review.content.slice(0, 120),
              images: review.media.length,
              canComment: review.canComment,
              comments: review.comments
            }))
          })
        }),
      image: Effect.fn(function*({ params: { media, suggestion } }) {
        yield* whileOn
        const draft = yield* sharable(preview.world, suggestion, Date.now())
        if (!mediaOf(effectiveDraft(draft)).includes(media)) return yield* missingImage(media)

        const image = yield* Effect.promise(() => readBlob(media))
        if (image === undefined) return yield* missingImage(media)

        return HttpServerResponse.uint8Array(new Uint8Array(yield* Effect.promise(() => image.arrayBuffer())), {
          contentType: image.type
        })
      }),
      publish: Effect.fn(function*({ params: { suggestion }, payload: { comments, content, images } }) {
        yield* whileOn
        if (!content.trim() && images.length === 0) {
          return yield* new InvalidRequest({ field: "content", problem: "invalid" })
        }

        const now = Date.now()
        const draft = yield* sharable(preview.world, suggestion, now)
        if (!reviewText(effectiveDraft(draft)).includes(content)) return yield* new Conflict({ reason: "staleUpdate" })

        const media = images.map((image) => image.id)
        const available = mediaOf(effectiveDraft(draft))
        const missing = media.find((id) => !available.includes(id) || !preview.world.media.has(id))
        if (missing !== undefined) return yield* missingImage(missing)
        if (activeOf(preview.world, suggestion, now).length >= REVIEW_LIMIT) {
          return yield* new Conflict({ reason: "reviewLimit" })
        }

        const id = crypto.randomUUID()
        const share = crypto.randomUUID()
        const expiresAt = Math.min(draft.expiresAt.epochMilliseconds, now + DAY)

        preview.act(approveReview(suggestion, id, share, content, JSON.stringify(media), comments, expiresAt))
        preview.update((changed) => {
          const review = changed.reviews.find((each) => each.id === id)
          if (review !== undefined) review.previews = images.map((image) => image.jpeg)
        })

        return ReviewLink.make({ url: reviewUrl({ id, share }), expiresAt: DateTime.makeUnsafe(expiresAt) })
      }),
      revoke: Effect.fn(function*({ params: { id, share, suggestion } }) {
        if (!preview.world.reviews.some((review) => review.suggestionId === suggestion && review.id === id)) {
          return yield* new NotFound({ resource: "review", id })
        }

        preview.act(withdrawReview(id, share))
      })
    })
  })
)
