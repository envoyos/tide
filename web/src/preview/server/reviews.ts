/**
 * The mock of Tide's draft review routes (`/reviews/…`, outside `TideApi`, as on the server): the owner's list of
 * approved copies and their comments, an image read for the browser to prepare, an approval behind a new share link,
 * and a link revoked. The same rules and statuses as `server/src/modules/review`: off answers 403 to an approval and
 * 404 to an image, an unknown or closed draft 404, text the draft doesn't hold or a sixth copy 409.
 * @stability unstable
 * @since 0.0.1
 */
import { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import { Approval, Inventory, ReviewId, ReviewLink, reviewText } from "@envoyos/tide-domain/review/Review"
import { mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft, isOpen } from "@envoyos/tide-domain/suggestions/Lifecycle"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"

import { readBlob } from "../blobs.ts"
import type { PreviewStore } from "../store.ts"
import { findSuggestion } from "../world/moves.ts"
import { approveReview, REVIEW_LIMIT, reviewUrl, withdrawReview } from "../world/reviews.ts"
import type { World } from "../world/World.ts"

const DAY = 86_400_000

const HEADERS = { "cache-control": "private, no-store" }

const status = (code: number) => new Response(null, { status: code, headers: HEADERS })

const json = (body: unknown, code = 200) =>
  new Response(JSON.stringify(body), { status: code, headers: { ...HEADERS, "content-type": "application/json" } })

const decodeApproval = Schema.decodeUnknownEffect(Approval, { onExcessProperty: "error" })
const encodeInventory = Schema.encodeSync(Schema.toCodecJson(Inventory))
const encodeLink = Schema.encodeSync(Schema.toCodecJson(ReviewLink))
const isUuid = Schema.is(Schema.String.check(Schema.isUUID()))

/** The draft a review is of, while it can still be shared: open, not expired, on an account not archived. */
const sharable = (world: World, id: SuggestionId, now: number) => {
  const suggestion = findSuggestion(world, id)?.record.suggestion
  const account = world.accounts.find((record) => record.account.id === suggestion?.accountId)?.account

  return suggestion === undefined || !isOpen(suggestion.status) || suggestion.expiresAt.epochMilliseconds <= now ||
      account === undefined || account.archivedAt !== null ?
    undefined :
    suggestion
}

/** The owner's active copies of a draft, newest last. */
const activeOf = (world: World, suggestion: SuggestionId, now: number) =>
  world.reviews.filter((review) => review.suggestionId === suggestion && review.expiresAt > now)

const route = Effect.fnUntraced(function*(store: PreviewStore, request: Request) {
  const [, , suggestion, ...rest] = new URL(request.url).pathname.split("/")
  if (!Schema.is(SuggestionId)(suggestion)) return status(404)

  const world = store.world
  const now = Date.now()
  const enabled = !store.settings.reviewsOff

  if (request.method === "GET" && rest.length === 0) {
    const active = activeOf(world, suggestion, now)

    return json(encodeInventory({
      enabled,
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
    }))
  }

  if (request.method === "GET" && rest[0] === "images" && rest.length === 2) {
    const media = rest[1]
    const draft = sharable(world, suggestion, now)
    if (!enabled || draft === undefined || !Schema.is(MediaId)(media)) return status(404)
    if (!world.media.has(media) || !mediaOf(effectiveDraft(draft)).includes(media)) return status(404)

    const image = yield* Effect.promise(() => readBlob(media))
    if (image === undefined) return status(404)

    return new Response(image, { headers: { ...HEADERS, "content-type": image.type } })
  }

  if (request.method === "POST" && rest.length === 0) {
    if (!enabled) return status(403)

    const body = yield* Effect.promise(() => request.json().catch(() => undefined))
    const approval = yield* decodeApproval(body).pipe(Effect.option)
    if (approval._tag === "None") return status(400)

    const { comments, content, images } = approval.value
    if (!content.trim() && images.length === 0) return status(400)

    const draft = sharable(world, suggestion, now)
    if (draft === undefined) return status(404)
    if (!reviewText(effectiveDraft(draft)).includes(content)) return status(409)

    const media = images.map((image) => image.id)
    if (!media.every((id) => mediaOf(effectiveDraft(draft)).includes(id) && world.media.has(id))) return status(404)
    if (activeOf(world, suggestion, now).length >= REVIEW_LIMIT) return status(409)

    const id = crypto.randomUUID()
    const share = crypto.randomUUID()
    const expiresAt = Math.min(draft.expiresAt.epochMilliseconds, now + DAY)

    store.act(approveReview(suggestion, id, share, content, JSON.stringify(media), comments, expiresAt))
    store.update((changed) => {
      const review = changed.reviews.find((each) => each.id === id)
      if (review !== undefined) review.previews = images.map((image) => image.jpeg)
    })

    return json(encodeLink({ url: reviewUrl({ id, share }), expiresAt: DateTime.makeUnsafe(expiresAt) }), 201)
  }

  if (request.method === "DELETE" && rest.length === 2) {
    const [id, share] = rest
    if (!Schema.is(ReviewId)(id) || !isUuid(share)) return status(404)
    if (!world.reviews.some((review) => review.suggestionId === suggestion && review.id === id)) return status(404)

    store.act(withdrawReview(id, share))
    return status(204)
  }

  return status(404)
})

/**
 * Builds the answer to a request to `/reviews/…` from the preview world, with the server's statuses. The answer never
 * fails: every refusal is a response.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const reviewsHandler = (store: PreviewStore) => (request: Request): Effect.Effect<Response> =>
  route(store, request)
