/**
 * The owner's approved excerpt of a single saved draft.
 * @stability unstable
 * @since 0.0.1
 */
import { Schema } from "effect"

import { MediaId } from "../Ids.ts"
import type { Draft } from "../suggestions/Draft.ts"

/**
 * Only text intended for the post. Directions to an author stay in Tide.
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const reviewText = (draft: Draft): string => {
  switch (draft.kind) {
    case "quote":
    case "post":
    case "reply":
    case "mentionReply":
      return draft.text ?? ""
    case "thread":
      return draft.parts.map((part) => part.text).join("\n\n")
    case "article":
      return [draft.title, ...draft.parts.flatMap((part) => part.heading ? [part.heading, part.text] : [part.text])]
        .join("\n\n")
    case "videoIdea":
      return draft.hook
    case "visual":
      return draft.caption ?? ""
  }
}

/**
 * The exact text and browser-rendered previews the owner approved.
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Approval = Schema.Struct({
  approved: Schema.Literal(true),
  content: Schema.String.check(Schema.isMaxLength(100000)),
  images: Schema.Array(Schema.Struct({
    id: MediaId,
    jpeg: Schema.NonEmptyString.check(Schema.isMaxLength(350000))
  })).check(Schema.isMaxLength(4)),
  comments: Schema.Boolean
})

/**
 * One approved review: its saved projection, behind one or more share links.
 *
 * @stability unstable
 * @category ids
 * @since 0.1.0
 */
export const ReviewId = Schema.String.check(Schema.isUUID()).pipe(
  Schema.brand("ReviewId"),
  Schema.annotate({ identifier: "@envoyos/tide-domain/review/Review/ReviewId" })
)

/**
 * @stability unstable
 * @category ids
 * @since 0.1.0
 */
export type ReviewId = typeof ReviewId.Type

/**
 * The URL is available once, on creation.
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const ReviewLink = Schema.Struct({
  url: Schema.String.check(Schema.isPattern(/^https:\/\//)),
  expiresAt: Schema.DateTimeUtc
})

/**
 * Active reviews and responses visible to the owner.
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Inventory = Schema.Struct({
  enabled: Schema.Boolean,
  remaining: Schema.Int,
  reviews: Schema.Array(Schema.Struct({
    id: ReviewId,
    /** The share link's id in Core. */
    share: Schema.String.check(Schema.isUUID()),
    expiresAt: Schema.DateTimeUtc,
    excerpt: Schema.String,
    images: Schema.Int,
    canComment: Schema.Boolean,
    comments: Schema.Array(Schema.String)
  }))
})
