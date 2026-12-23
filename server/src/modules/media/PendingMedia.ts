import { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { type Conflict, InvalidRequest, type Unavailable } from "@envoyos/tide-domain/Errors"
import type { MediaId, SuggestionId, UserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { Database } from "../../platform/db/Database.ts"
import { ObjectStorage, type StorageError } from "../../platform/storage/ObjectStorage.ts"
import { outageFailure, uploadFailure } from "../../platform/storage/StorageError.ts"
import { imageSize } from "./ImageSize.ts"
import { storedMedia } from "./tables.ts"

/**
 * An image announced for upload: its id, where it goes, and the type, size and digest its uploader declared.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface AnnouncedMedia {
  readonly id: MediaId
  readonly source: "draft" | "screenshot"
  readonly suggestionId: SuggestionId | null
  readonly key: string
  readonly contentType: string
  readonly bytes: number
  readonly sha256: string
}

/**
 * The stored image a confirm or a removal acts on.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type MediaRow = Pick<typeof storedMedia.$inferSelect, "id" | "key" | "contentType" | "upload" | "confirmedAt">

/**
 * Images the browser or an agent uploads straight to Core: `reserve` records the image and has Core hold room for it
 * and sign a PUT URL per part; `confirm` publishes it once the parts arrived and keeps it only when its first bytes
 * are the image type it was announced as (Core already checked its size and digest); `forget` deletes it, published
 * or not. A full quota is `Conflict { storageFull }` and a storage outage `Unavailable`.
 *
 * @stability unstable
 * @category services
 * @since 0.1.0
 */
export class PendingMedia extends Context.Service<PendingMedia, {
  readonly reserve: (
    userId: UserId,
    media: AnnouncedMedia
  ) => Effect.Effect<MediaUpload, Conflict | Unavailable>
  /** `InvalidRequest { missing }` while a part is unsent; `{ invalid }`, and the image deleted, when it isn't one. */
  readonly confirm: (userId: UserId, row: MediaRow) => Effect.Effect<void, InvalidRequest | Unavailable>
  readonly forget: (userId: UserId, row: MediaRow) => Effect.Effect<void, StorageError>
}>()("@envoyos/tide-server/PendingMedia") {
  static readonly layer = Layer.effect(
    PendingMedia,
    Effect.gen(function*() {
      const db = yield* Database
      const storage = yield* ObjectStorage

      const owned = (userId: UserId, id: MediaId) => and(eq(storedMedia.userId, userId), eq(storedMedia.id, id))

      const reserve = Effect.fn("PendingMedia.reserve")(function*(userId: UserId, media: AnnouncedMedia) {
        const now = yield* DateTime.now
        const upload = yield* storage.reserveUpload(media.key, media).pipe(Effect.catch(uploadFailure))
        yield* db.insert(storedMedia).values({
          userId,
          id: media.id,
          source: media.source,
          xPostId: null,
          n: null,
          suggestionId: media.suggestionId,
          key: media.key,
          contentType: media.contentType,
          bytes: media.bytes,
          width: null,
          height: null,
          sourceUrl: null,
          upload: upload.id,
          createdAt: now,
          confirmedAt: null
        }).pipe(Effect.orDie)
        return new MediaUpload({
          mediaId: media.id,
          parts: upload.parts,
          partSize: upload.partSize,
          expiresAt: DateTime.makeUnsafe(upload.expiresAt)
        })
      })

      const forget = Effect.fn("PendingMedia.forget")(function*(userId: UserId, row: MediaRow) {
        if (row.confirmedAt === null && row.upload !== null) yield* storage.abortUpload(row.key, row.upload)
        yield* storage.delete(row.key)
        yield* db.delete(storedMedia).where(owned(userId, row.id)).pipe(Effect.orDie)
      })

      const refuse = (userId: UserId, row: MediaRow) =>
        forget(userId, row).pipe(
          Effect.catch(outageFailure),
          Effect.andThen(Effect.fail(new InvalidRequest({ field: "media", problem: "invalid" })))
        )

      const confirm = Effect.fn("PendingMedia.confirm")(function*(userId: UserId, row: MediaRow) {
        if (row.confirmedAt !== null) return
        if (row.upload === null) return yield* new InvalidRequest({ field: "media", problem: "missing" })

        const publication = yield* storage.publishUpload(row.key, row.upload).pipe(Effect.catch(outageFailure))
        if (publication._tag === "Missing") return yield* new InvalidRequest({ field: "media", problem: "missing" })
        if (publication._tag === "Rejected") return yield* refuse(userId, row)

        const head = yield* storage.peek(row.key).pipe(Effect.catch(outageFailure))
        const size = Option.isSome(head) ? imageSize(head.value.subarray(0, 64 * 1024)) : undefined
        if (size === undefined || size.contentType !== row.contentType) return yield* refuse(userId, row)

        yield* db.update(storedMedia).set({
          bytes: publication.bytes,
          width: size.width,
          height: size.height,
          confirmedAt: yield* DateTime.now
        }).where(owned(userId, row.id)).pipe(Effect.orDie)
      })

      return PendingMedia.of({ reserve, confirm, forget })
    })
  )
}
