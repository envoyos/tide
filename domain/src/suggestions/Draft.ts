/**
 * What a suggestion proposes, by kind: a reply's angle, a post's text, a thread's parts, an article's sections, a video
 * idea's beats, a visual's brief. Each draft carries its `kind`, so it decodes alone and is checked against its
 * suggestion with one comparison.
 *
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"
import { MediaId } from "../Ids.ts"
import { PREMIUM_POST_LIMIT } from "../text/PostLength.ts"

/**
 * The image types a draft takes, and their largest size in bytes (X's limits).
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const DRAFT_MEDIA = {
  "image/png": 5_000_000,
  "image/jpeg": 5_000_000,
  "image/webp": 5_000_000,
  "image/gif": 15_000_000
} as const

/**
 * The most images a quote, post or visual holds, and each part of a thread, as on X.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const DRAFT_MEDIA_COUNT = 4

/**
 * The longest each draft field may be, in characters, and how many items each list holds. A post's text and a
 * thread part follow `PREMIUM_POST_LIMIT`.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const DRAFT_LIMITS = {
  angle: 280,
  title: 300,
  heading: 200,
  body: 25_000,
  hook: 280,
  beat: 500,
  length: 40,
  brief: 2000,
  threadParts: { min: 2, max: 25 },
  articleParts: { min: 1, max: 100 },
  beats: { min: 1, max: 20 }
} as const

const Text = (max: number) => Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(max))

const Media = Schema.Array(MediaId).check(Schema.isMaxLength(DRAFT_MEDIA_COUNT), Schema.isUnique())

/**
 * A reply: `angle` is what to say, in one line; `text` an optional ready reply.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ReplyDraft = Schema.Struct({
  kind: Schema.Literal("reply"),
  angle: Text(DRAFT_LIMITS.angle),
  text: Schema.optionalKey(Text(PREMIUM_POST_LIMIT))
})

/**
 * A reply to someone who mentioned or replied to the account: an angle and an optional ready reply.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const MentionDraft = Schema.Struct({
  kind: Schema.Literal("mentionReply"),
  angle: Text(DRAFT_LIMITS.angle),
  text: Schema.optionalKey(Text(PREMIUM_POST_LIMIT))
})

/**
 * A quote: what the account adds, and up to four images.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const QuoteDraft = Schema.Struct({
  kind: Schema.Literal("quote"),
  text: Text(PREMIUM_POST_LIMIT),
  media: Schema.optionalKey(Media)
})

/**
 * An original post, and up to four images.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const PostDraft = Schema.Struct({
  kind: Schema.Literal("post"),
  text: Text(PREMIUM_POST_LIMIT),
  media: Schema.optionalKey(Media)
})

/**
 * A thread of 2 to 25 parts, each its text and up to four images.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ThreadDraft = Schema.Struct({
  kind: Schema.Literal("thread"),
  parts: Schema.Array(Schema.Struct({ text: Text(PREMIUM_POST_LIMIT), media: Schema.optionalKey(Media) })).check(
    Schema.isMinLength(DRAFT_LIMITS.threadParts.min),
    Schema.isMaxLength(DRAFT_LIMITS.threadParts.max)
  )
})

/**
 * An X article: a title and 1 to 100 parts, each an optional heading and its text.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ArticleDraft = Schema.Struct({
  kind: Schema.Literal("article"),
  title: Text(DRAFT_LIMITS.title),
  parts: Schema.Array(
    Schema.Struct({ heading: Schema.optionalKey(Text(DRAFT_LIMITS.heading)), text: Text(DRAFT_LIMITS.body) })
  ).check(
    Schema.isMinLength(DRAFT_LIMITS.articleParts.min),
    Schema.isMaxLength(DRAFT_LIMITS.articleParts.max)
  )
})

/**
 * A video to record: its hook (the first line said), its beats in order, and its length as the author wrote it
 * ("45 seconds").
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const VideoIdeaDraft = Schema.Struct({
  kind: Schema.Literal("videoIdea"),
  hook: Text(DRAFT_LIMITS.hook),
  beats: Schema.Array(Text(DRAFT_LIMITS.beat)).check(
    Schema.isMinLength(DRAFT_LIMITS.beats.min),
    Schema.isMaxLength(DRAFT_LIMITS.beats.max)
  ),
  length: Schema.optionalKey(Text(DRAFT_LIMITS.length))
})

/**
 * An image to make, then post: the brief, an optional caption, and the images once made.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const VisualDraft = Schema.Struct({
  kind: Schema.Literal("visual"),
  brief: Text(DRAFT_LIMITS.brief),
  caption: Schema.optionalKey(Text(PREMIUM_POST_LIMIT)),
  media: Schema.optionalKey(Media)
})

/**
 * A suggestion's draft, by kind.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Draft = Schema.Union([
  ReplyDraft,
  MentionDraft,
  QuoteDraft,
  PostDraft,
  ThreadDraft,
  ArticleDraft,
  VideoIdeaDraft,
  VisualDraft
])

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Draft = typeof Draft.Type

/**
 * The text a post made from `draft` would carry, for comparing with posts: a reply's ready text (else its angle), a
 * post's or quote's text, a thread's first part, an article's title, a video idea's hook, a visual's caption (else its
 * brief).
 *
 * **Example** (A reply without a ready text)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { textOf } from "@envoyos/tide-domain/suggestions/Draft"
 *
 * assert.strictEqual(textOf({ kind: "reply", angle: "Ask how they test it" }), "Ask how they test it")
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const textOf = (draft: Draft): string => {
  switch (draft.kind) {
    case "reply":
    case "mentionReply":
      return draft.text ?? draft.angle
    case "quote":
    case "post":
      return draft.text
    case "thread":
      return draft.parts[0]?.text ?? ""
    case "article":
      return draft.title
    case "videoIdea":
      return draft.hook
    case "visual":
      return draft.caption ?? draft.brief
  }
}

/**
 * A thread's part texts in order; none for the other kinds.
 *
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const partTexts = (draft: Draft): ReadonlyArray<string> =>
  draft.kind === "thread" ? draft.parts.map((part) => part.text) : []

/**
 * Every image in `draft`, in order.
 *
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const mediaOf = (draft: Draft): ReadonlyArray<MediaId> => {
  switch (draft.kind) {
    case "quote":
    case "post":
    case "visual":
      return draft.media ?? []
    case "thread":
      return draft.parts.flatMap((part) => part.media ?? [])
    default:
      return []
  }
}

/**
 * The most images `draft` holds in all: `DRAFT_MEDIA_COUNT` for a quote, post or visual, that many for each part of a
 * thread, none for the other kinds.
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const mediaCapacity = (draft: Draft): number => {
  switch (draft.kind) {
    case "quote":
    case "post":
    case "visual":
      return DRAFT_MEDIA_COUNT
    case "thread":
      return DRAFT_MEDIA_COUNT * draft.parts.length
    default:
      return 0
  }
}

// `undefined` when `media` is full and `id` isn't in it already.
const appended = (media: ReadonlyArray<MediaId> | undefined, id: MediaId) => {
  if (media?.includes(id)) return media
  if ((media?.length ?? 0) >= DRAFT_MEDIA_COUNT) return undefined
  return [...(media ?? []), id]
}

const removed = <A extends { readonly media?: ReadonlyArray<MediaId> }>(value: A, id: MediaId): A => {
  if (value.media === undefined) return value
  const { media, ...rest } = value
  const kept = media.filter((other) => other !== id)
  return (kept.length === 0 ? rest : { ...rest, media: kept }) as A
}

/**
 * `draft` with the image `id` added (in a thread, to its part `part`); `undefined` for a kind that holds no images, a
 * part the thread doesn't have, or a draft or part that already holds `DRAFT_MEDIA_COUNT` images.
 *
 * **Example** (An image on a thread's second part)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { MediaId } from "@envoyos/tide-domain/Ids"
 * import { withMedia } from "@envoyos/tide-domain/suggestions/Draft"
 *
 * const id = MediaId.make("media_01m9d3xr80f8dr5gymwqvafe69")
 * const thread = { kind: "thread" as const, parts: [{ text: "One" }, { text: "Two" }] }
 * assert.deepStrictEqual(withMedia(thread, id, 1), { kind: "thread", parts: [{ text: "One" }, { text: "Two", media: [id] }] })
 * ```
 *
 * @stability unstable
 * @category combinators
 * @since 0.0.1
 */
export const withMedia = (draft: Draft, id: MediaId, part: number): Draft | undefined => {
  switch (draft.kind) {
    case "quote":
    case "post":
    case "visual": {
      const media = appended(draft.media, id)
      return media === undefined ? undefined : { ...draft, media }
    }
    case "thread": {
      const media = appended(draft.parts[part]?.media, id)
      if (part < 0 || part >= draft.parts.length || media === undefined) return undefined
      return { ...draft, parts: draft.parts.map((each, index) => index === part ? { ...each, media } : each) }
    }
    default:
      return undefined
  }
}

/**
 * `draft` without the image `id`, wherever it was.
 *
 * @stability unstable
 * @category combinators
 * @since 0.0.1
 */
export const withoutMedia = (draft: Draft, id: MediaId): Draft => {
  switch (draft.kind) {
    case "quote":
    case "post":
    case "visual":
      return removed(draft, id)
    case "thread":
      return { ...draft, parts: draft.parts.map((part) => removed(part, id)) }
    default:
      return draft
  }
}

/**
 * Whether two drafts are the same, field by field.
 *
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const sameDraft: (a: Draft, b: Draft) => boolean = Schema.toEquivalence(Draft)
