// Draft reviews as Core keeps them for Tide: each approved copy of a draft behind one share link, the comments
// reviewers leave on it, and the link withdrawn. Approving, commenting and revoking are actions, so a reload keeps the
// links being reviewed. The approved image previews stay out of the actions (each is up to 350 kB of JPEG): they last
// for the tab, and after a reload the review page shows the draft's own images instead.
import type { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"

import { defineAction } from "../store.ts"
import type { World } from "./World.ts"

/** Where the made-up share links point: never a real host. */
export const REVIEW_ORIGIN = "https://review.preview.invalid"

/** Approved copies a draft can have at once, as on the server. */
export const REVIEW_LIMIT = 5

/** One approved copy of a draft and the share link to it. */
export interface ReviewRecord {
  readonly id: string
  readonly share: string
  readonly suggestionId: SuggestionId
  readonly content: string
  readonly media: ReadonlyArray<MediaId>
  readonly canComment: boolean
  readonly expiresAt: number
  readonly comments: Array<string>
  /** The approved JPEGs (base64), for this tab only. */
  previews: ReadonlyArray<string>
}

/** The share link Core would hand out for a review. */
export const reviewUrl = (review: Pick<ReviewRecord, "id" | "share">) =>
  `${REVIEW_ORIGIN}/draft/${review.id}/${review.share}`

/** The review a share link opens, while it is active at `now`. */
export const reviewAt = (world: World, url: string, now: number): ReviewRecord | undefined =>
  world.reviews.find((review) => reviewUrl(review) === url && review.expiresAt > now)

/** A draft approved for review (`media` as JSON), behind a new link that expires at `expiresAt`. */
export const approveReview = defineAction(
  "approveReview",
  (world, suggestionId, id, share, content, media, canComment, expiresAt) => {
    world.reviews.push({
      id: String(id),
      share: String(share),
      suggestionId: String(suggestionId) as SuggestionId,
      content: String(content),
      media: JSON.parse(String(media)) as Array<MediaId>,
      canComment: canComment === true,
      expiresAt: Number(expiresAt),
      comments: [],
      previews: []
    })

    return []
  }
)

/** A reviewer's comment on the review behind a link. */
export const commentOnReview = defineAction("commentOnReview", (world, id, share, text) => {
  world.reviews.find((review) => review.id === id && review.share === share)?.comments.push(String(text))

  return []
})

/** A review's link revoked: the copy is gone with it. */
export const withdrawReview = defineAction("withdrawReview", (world, id, share) => {
  world.reviews = world.reviews.filter((review) => review.id !== id || review.share !== share)

  return []
})
