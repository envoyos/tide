import type { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Conflict, InvalidRequest, NotFound, type Unavailable } from "@envoyos/tide-domain/Errors"
import { MediaId, type SuggestionId, type UserId } from "@envoyos/tide-domain/Ids"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { type Draft, DRAFT_MEDIA, mediaCapacity, withMedia, withoutMedia } from "@envoyos/tide-domain/suggestions/Draft"
import { isOpen } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { and, count, eq, inArray, isNotNull, isNull, lt, or } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { typeid } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { outageFailure } from "../../platform/storage/StorageError.ts"
import { PendingMedia } from "../media/PendingMedia.ts"
import { storedMedia } from "../media/tables.ts"
import { owned, SuggestionMoves } from "./SuggestionMoves.ts"
import { suggestions } from "./tables.ts"

/** An upload never confirmed is forgotten after an hour. */
const PENDING_TTL = Duration.hours(1)
/**
 * Draft images are kept this long after their suggestion closed: a week when skipped, expired or withdrawn, 90 days
 * when posted.
 */
const KEPT_CLOSED = Duration.days(7)
const KEPT_POSTED = Duration.days(90)

const EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" } as const

type DraftType = keyof typeof DRAFT_MEDIA

/** The draft an image confirmed by `by` goes into: the author's untouched proposal, else the owner's version. */
const draftFor = (
  by: Origin,
  current: { readonly status: string; readonly draft: Draft; readonly yourDraft: Draft | null }
): "draft" | "yourDraft" =>
  by.kind !== "owner" && current.status === "proposed" && current.yourDraft === null ? "draft" : "yourDraft"

/**
 * Images for a draft, uploaded by the browser or agent straight to Core, never through the server: five-minute
 * signed part URLs for an image of X's types and sizes (at most four a post, or a thread's part, within the user's storage), then a
 * confirm that checks the file is what it said (type, size), reads its dimensions and writes it into a draft: the
 * author's while it is their proposal the owner hasn't edited, else the owner's version. A sweep deletes images of
 * closed drafts after a while, of suggestions gone, and uploads never confirmed.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class SuggestionMedia extends Context.Service<SuggestionMedia, {
  readonly upload: (
    userId: UserId,
    id: SuggestionId,
    file: { readonly contentType: DraftType; readonly bytes: number; readonly sha256: string }
  ) => Effect.Effect<MediaUpload, NotFound | Conflict | InvalidRequest | Unavailable>
  /** Confirms an upload into the draft, at a thread's part `part` (the first when left out). */
  readonly confirm: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    mediaId: MediaId,
    part: number
  ) => Effect.Effect<Suggestion, NotFound | InvalidRequest | Unavailable>
  /** Deletes an image, and takes it out of both drafts. */
  readonly remove: (userId: UserId, id: SuggestionId, mediaId: MediaId) => Effect.Effect<void, NotFound | Unavailable>
  /** Deletes the user's images no longer kept: the cleanup cron. Returns how many. */
  readonly sweep: (userId: UserId) => Effect.Effect<number>
}>()("@envoyos/tide-server/SuggestionMedia") {
  static readonly layer = Layer.effect(
    SuggestionMedia,
    Effect.gen(function*() {
      const db = yield* Database
      const pending = yield* PendingMedia
      const { move } = yield* SuggestionMoves

      const suggestionOf = Effect.fnUntraced(function*(userId: UserId, id: SuggestionId) {
        const [row] = yield* db.select().from(suggestions).where(owned(userId, id)).pipe(Effect.orDie)
        if (row === undefined) return yield* new NotFound({ resource: "suggestion", id })
        return row
      })

      const mediaOf = Effect.fnUntraced(function*(userId: UserId, id: SuggestionId, mediaId: MediaId) {
        const [row] = yield* db.select().from(storedMedia).where(and(
          eq(storedMedia.userId, userId),
          eq(storedMedia.id, mediaId),
          eq(storedMedia.suggestionId, id)
        )).pipe(Effect.orDie)
        if (row === undefined) return yield* new NotFound({ resource: "media", id: mediaId })
        return row
      })

      const upload = Effect.fn("SuggestionMedia.upload")(function*(
        userId: UserId,
        id: SuggestionId,
        file: { readonly contentType: DraftType; readonly bytes: number; readonly sha256: string }
      ) {
        const suggestion = yield* suggestionOf(userId, id)
        if (!isOpen(suggestion.status)) return yield* new Conflict({ reason: "statusNotAllowed" })
        if (file.bytes <= 0 || file.bytes > DRAFT_MEDIA[file.contentType]) {
          return yield* new InvalidRequest({ field: "bytes", problem: "outOfRange" })
        }
        const [held] = yield* db.select({ n: count() }).from(storedMedia).where(
          and(eq(storedMedia.userId, userId), eq(storedMedia.suggestionId, id))
        ).pipe(Effect.orDie)
        // The part is named only at confirm, so an upload counts against the whole draft; confirm checks the part.
        const capacity = Math.max(
          mediaCapacity(suggestion.draft),
          suggestion.yourDraft === null ? 0 : mediaCapacity(suggestion.yourDraft)
        )
        if ((held?.n ?? 0) >= capacity) return yield* new Conflict({ reason: "mediaLimit" })

        // Pending until confirmed; Core holds its declared size against the limit meanwhile.
        const mediaId = MediaId.make(typeid("media").toString())
        return yield* pending.reserve(userId, {
          ...file,
          id: mediaId,
          source: "draft",
          suggestionId: id,
          key: `users/${userId}/suggestions/${id}/${mediaId}.${EXTENSION[file.contentType]}`
        })
      })

      const confirm = Effect.fn("SuggestionMedia.confirm")(
        function*(userId: UserId, by: Origin, id: SuggestionId, mediaId: MediaId, part: number) {
          const suggestion = yield* suggestionOf(userId, id)
          const row = yield* mediaOf(userId, id, mediaId)
          // Replies, articles and video ideas hold no images; a thread only on the parts it has, four a part.
          const target = draftFor(by, suggestion) === "draft"
            ? suggestion.draft
            : suggestion.yourDraft ?? suggestion.draft
          if (withMedia(target, mediaId, part) === undefined) {
            return yield* new InvalidRequest({ field: "mediaId", problem: "notAllowed" })
          }

          yield* pending.confirm(userId, row)

          return yield* move(userId, by, id, {
            to: (current) => current.status,
            allowed: () => true,
            changes: (current) =>
              draftFor(by, current) === "draft"
                ? { draft: withMedia(current.draft, mediaId, part) ?? current.draft }
                : { yourDraft: withMedia(current.yourDraft ?? current.draft, mediaId, part) ?? current.yourDraft },
            event: () => undefined
            // Allowed in every status, and the status and target stay: nothing can refuse it.
          }).pipe(Effect.catchTag("Conflict", Effect.die))
        }
      )

      const remove = Effect.fn("SuggestionMedia.remove")(function*(userId: UserId, id: SuggestionId, mediaId: MediaId) {
        const suggestion = yield* suggestionOf(userId, id)
        yield* pending.forget(userId, yield* mediaOf(userId, id, mediaId)).pipe(Effect.catch(outageFailure))
        yield* db.update(suggestions).set({
          draft: withoutMedia(suggestion.draft, mediaId),
          yourDraft: suggestion.yourDraft === null ? null : withoutMedia(suggestion.yourDraft, mediaId)
        }).where(owned(userId, id)).pipe(Effect.orDie)
      })

      const sweep = Effect.fn("SuggestionMedia.sweep")(function*(userId: UserId) {
        const now = yield* DateTime.now
        const ago = (duration: Duration.Duration) => DateTime.subtractDuration(now, duration)
        const rows = yield* db.select({
          id: storedMedia.id,
          key: storedMedia.key,
          contentType: storedMedia.contentType,
          upload: storedMedia.upload,
          confirmedAt: storedMedia.confirmedAt
        }).from(storedMedia)
          .leftJoin(
            suggestions,
            and(eq(suggestions.userId, storedMedia.userId), eq(suggestions.id, storedMedia.suggestionId))
          )
          .where(and(
            eq(storedMedia.userId, userId),
            inArray(storedMedia.source, ["draft", "screenshot"]),
            or(
              and(isNull(storedMedia.confirmedAt), lt(storedMedia.createdAt, ago(PENDING_TTL))),
              // A draft's image whose suggestion is gone (deleted with every suggestion in phase 03's migration).
              and(eq(storedMedia.source, "draft"), isNotNull(storedMedia.confirmedAt), isNull(suggestions.id)),
              and(
                inArray(suggestions.status, ["skipped", "expired", "withdrawn"]),
                lt(suggestions.updatedAt, ago(KEPT_CLOSED))
              ),
              and(eq(suggestions.status, "posted"), lt(suggestions.updatedAt, ago(KEPT_POSTED)))
            )
          )).pipe(Effect.orDie)
        let removed = 0
        for (const row of rows) {
          const result = yield* Effect.result(pending.forget(userId, row))
          if (result._tag === "Success") removed++
          else {
            yield* Effect.logWarning("Draft cleanup deferred", { mediaId: row.id, operation: result.failure.operation })
          }
        }
        return removed
      })

      return SuggestionMedia.of({ upload, confirm, remove, sweep })
    })
  )
}
