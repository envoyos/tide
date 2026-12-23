/**
 * Owner-approved snapshots. Core owns link secrets, redemption and comments.
 * @stability unstable
 * @since 0.1.0
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { listDocuments, publishDocument, revokeDocument } from "@envoyos/runtime/Sharing"
import { DocumentView } from "@envoyos/sdk/Sharing"
import type { MediaId } from "@envoyos/tide-domain/Ids"
import { type Approval, Inventory, ReviewId, ReviewLink, reviewText } from "@envoyos/tide-domain/review/Review"
import { DRAFT_MEDIA, mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft, isOpen } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { and, eq, gt, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm"
import { Data, DateTime, Effect, Option, Schema } from "effect"
import { createHash, randomUUID } from "node:crypto"

import { Database, type Executor } from "../../platform/db/Database.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import { accounts } from "../accounts/tables.ts"
import { storedMedia } from "../media/tables.ts"
import { suggestions } from "../suggestions/tables.ts"
import { draftReviews } from "./tables.ts"

/** @internal */
export class ReviewError extends Data.TaggedError("ReviewError")<{ readonly status: 400 | 403 | 404 | 409 }> {}

const reviewLimit = 5

type Source = Pick<typeof draftReviews.$inferSelect, "userId" | "suggestionId">
const owned = ({ userId, suggestionId }: Source) =>
  and(
    eq(draftReviews.userId, userId),
    eq(draftReviews.suggestionId, suggestionId)
  )

const saved = Effect.fnUntraced(function*(db: Executor, source: Source, now: DateTime.Utc, lock = false) {
  const query = db.select({
    draft: suggestions.draft,
    yourDraft: suggestions.yourDraft,
    expiresAt: suggestions.expiresAt,
    status: suggestions.status
  }).from(suggestions).innerJoin(
    accounts,
    and(
      eq(suggestions.userId, accounts.userId),
      eq(suggestions.accountId, accounts.id)
    )
  ).where(and(
    eq(suggestions.userId, source.userId),
    eq(suggestions.id, source.suggestionId),
    gt(suggestions.expiresAt, now),
    isNull(accounts.archivedAt)
  ))
  const [row] = yield* (lock ? query.for("update", { of: suggestions }) : query)
  if (!row || !isOpen(row.status)) return yield* new ReviewError({ status: 404 })
  return { draft: effectiveDraft(row), expiresAt: row.expiresAt }
})

const attachments = Effect.fnUntraced(function*(
  db: Executor,
  source: Source,
  selected: ReadonlyArray<MediaId>,
  available: ReadonlyArray<MediaId>
) {
  if (!selected.length) return []
  if (!selected.every((id) => available.includes(id))) return yield* new ReviewError({ status: 404 })
  const rows = yield* db.select({ key: storedMedia.key, contentType: storedMedia.contentType }).from(storedMedia)
    .where(and(
      eq(storedMedia.userId, source.userId),
      eq(storedMedia.suggestionId, source.suggestionId),
      eq(storedMedia.source, "draft"),
      isNotNull(storedMedia.confirmedAt),
      inArray(storedMedia.id, selected.map((id) => id))
    ))
  if (rows.length !== selected.length) return yield* new ReviewError({ status: 404 })
  return rows
})

/** @internal Read a confirmed attachment for the owner's browser to resize and strip metadata. */
export const reviewImage = Effect.fnUntraced(function*(source: Source, id: MediaId) {
  const db = yield* Database
  const { draft } = yield* saved(db, source, yield* DateTime.now)
  const [image] = yield* attachments(db, source, [id], mediaOf(draft))
  if (!image || !Object.hasOwn(DRAFT_MEDIA, image.contentType)) return yield* new ReviewError({ status: 404 })
  const file = yield* (yield* ObjectStorage).get(image.key)
  if (Option.isNone(file) || file.value.contentType !== image.contentType) {
    return yield* new ReviewError({ status: 404 })
  }
  return file.value
})

/** @internal Core may only resolve a saved, still-available projection. No issuer or storage calls. */
export const resolveReview = Effect.fnUntraced(function*(resource: string, id: string) {
  if (resource !== "draft" || !Schema.is(ReviewId)(id)) return undefined
  const db = yield* Database
  const now = yield* DateTime.now
  const [row] = yield* db.select().from(draftReviews).where(
    and(eq(draftReviews.id, id), gt(draftReviews.expiresAt, now))
  )
  if (!row) return undefined
  const { draft } = yield* saved(db, row, now)
  yield* attachments(db, row, row.media, mediaOf(draft))
  return row.view
}, Effect.catchTag("ReviewError", () => Effect.succeed(undefined)))

const available = Effect.gen(function*() {
  const decision = yield* (yield* InstalledSession).check("sharing.documents", "draft")
  return decision.decision === "allow"
})

/** @internal Each approval creates a new pinned link. The callback needs a committed projection. */
export const approveReview = Effect.fnUntraced(function*(source: Source, approval: typeof Approval.Type) {
  if (!(yield* available)) return yield* new ReviewError({ status: 403 })
  const { content } = approval
  const title = "Draft for review"
  const images = approval.images.map(({ jpeg }) => jpeg)
  const revision = createHash("sha256").update(
    JSON.stringify(images.length ? [title, content, images] : [title, content])
  ).digest("hex")
  const view = { title, content, revision, ...(images.length ? { images } : {}) }
  if ((!content.trim() && !images.length) || !Schema.is(DocumentView)(view)) {
    return yield* new ReviewError({ status: 400 })
  }

  const db = yield* Database
  const id = ReviewId.make(randomUUID())
  const media = approval.images.map((image) => image.id)
  const now = yield* DateTime.now
  const expiresAt = yield* db.transaction(Effect.fnUntraced(function*(tx) {
    const current = yield* saved(tx, source, now, true)
    if (!reviewText(current.draft).includes(content)) return yield* new ReviewError({ status: 409 })
    yield* attachments(tx, source, media, mediaOf(current.draft))
    const active = yield* tx.select({ id: draftReviews.id }).from(draftReviews)
      .where(and(owned(source), gt(draftReviews.expiresAt, now))).limit(reviewLimit)
    if (active.length === reviewLimit) return yield* new ReviewError({ status: 409 })
    const expiresAt = Math.min(DateTime.toEpochMillis(current.expiresAt), DateTime.toEpochMillis(now) + 86_400_000)
    yield* tx.insert(draftReviews).values({ ...source, id, expiresAt: DateTime.makeUnsafe(expiresAt), view, media })
    return expiresAt
  }))

  const link = yield* publishDocument("draft", id, revision, {
    actions: approval.comments ? ["preview", "comment"] : ["preview"],
    expiresAt,
    live: false
  }).pipe(Effect.onError(() => db.delete(draftReviews).where(eq(draftReviews.id, id)).pipe(Effect.orDie)))
  return ReviewLink.make({ url: link.url, expiresAt: DateTime.makeUnsafe(expiresAt) })
})

/** @internal Keep revocation and comment access available when publication is switched off. */
export const reviewInventory = Effect.fnUntraced(function*(source: Source, enabled: boolean) {
  const db = yield* Database
  const now = yield* DateTime.now
  const rows = yield* db.select({
    id: draftReviews.id,
    excerpt: sql<string>`left(${draftReviews.view}->>'content', 120)`,
    media: draftReviews.media
  }).from(draftReviews).where(and(owned(source), gt(draftReviews.expiresAt, now)))
  const reviews = yield* Effect.forEach(rows, (row) =>
    listDocuments("draft", row.id).pipe(
      Effect.map((links) => links.map((link) => ({
        id: row.id,
        share: link.id,
        excerpt: row.excerpt,
        images: row.media.length,
        canComment: link.actions.includes("comment"),
        expiresAt: DateTime.makeUnsafe(link.expiresAt),
        comments: link.comments
      })))
    ), { concurrency: 2 })
  return Inventory.make({
    enabled: enabled && (yield* available),
    remaining: reviewLimit - rows.length,
    reviews: reviews.flat()
  })
})

/** @internal */
export const withdrawReview = Effect.fnUntraced(function*(source: Source, id: ReviewId, share: string) {
  const db = yield* Database
  const where = and(owned(source), eq(draftReviews.id, id))
  const [row] = yield* db.select({ id: draftReviews.id }).from(draftReviews).where(where)
  if (!row) return yield* new ReviewError({ status: 404 })
  yield* revokeDocument("draft", id, share)
  yield* db.delete(draftReviews).where(where)
})

/** @internal */
export const expireReviews = Effect.gen(function*() {
  const db = yield* Database
  yield* db.delete(draftReviews).where(lte(draftReviews.expiresAt, yield* DateTime.now))
})
