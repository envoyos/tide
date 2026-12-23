/**
 * Logical Tide keys resolve to immutable EnvoyOS file versions.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import * as Storage from "@envoyos/runtime/Storage"
import { type ObjectId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { StorageFailure } from "@envoyos/sdk/Storage"
import { and, eq, sql } from "drizzle-orm"
import { Clock, Context, Duration, Effect, Layer, Option } from "effect"
import { HttpClient } from "effect/http"
import { createHash, randomUUID } from "node:crypto"
import { fromString, toUUID } from "typeid-js"
import { capabilities } from "../Capabilities.ts"

import { AppConfig } from "../../config/AppConfig.ts"
import { Database } from "../db/Database.ts"
import { read, write } from "./Bytes.ts"
import { StorageError } from "./StorageError.ts"
import { files, fileWrites } from "./tables.ts"

export { StorageError }

// Core signs a part's PUT URL for five minutes.
const PART_URL_TTL = Duration.minutes(5)

// Why Core refuses to publish an upload: a part not sent or a reservation that lapsed, or bytes that don't match.
const unpublished = { Incomplete: "Missing", Expired: "Missing", Rejected: "Rejected", Integrity: "Rejected" } as const

const observeStorage = <A, E, R>(request: Effect.Effect<A, E, R>) =>
  request.pipe(
    Effect.tap(() =>
      Effect.sync(() => {
        capabilities.storage = "available"
      })
    ),
    Effect.tapError(() =>
      Effect.sync(() => {
        capabilities.storage = "unavailable"
      })
    )
  )

/**
 * An object: its bytes and their media type.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface StoredObject {
  readonly body: Uint8Array
  readonly contentType: string
}

/**
 * What the store says about an object without reading it: its size and media type.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ObjectHead {
  readonly bytes: number
  readonly contentType: string
}

/**
 * An object in a listing: its key and size in bytes.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ListedObject {
  readonly key: string
  readonly bytes: number
}

/**
 * A file as Core keeps it, found without Tide's key index: its Core id, name (the last segment of its key), size,
 * digest and media type.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PublishedFile {
  readonly id: ObjectId
  readonly name: string
  readonly bytes: number
  readonly sha256: string
  readonly contentType: string
}

/**
 * An upload Core holds room for: its id, the signed PUT URL of each part in order, the size of every part but the
 * last, and when the URLs stop working (epoch milliseconds).
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PendingUpload {
  readonly id: string
  readonly parts: readonly [string, ...Array<string>]
  readonly partSize: number
  readonly expiresAt: number
}

/**
 * What publishing an upload found: a part not sent yet or a reservation that expired (`Missing`), bytes that don't
 * match the declared size and digest (`Rejected`), or the published object.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Publication =
  | { readonly _tag: "Missing" }
  | { readonly _tag: "Rejected" }
  | ({ readonly _tag: "Published" } & ObjectHead)

/**
 * The object store, by key (`users/<userId>/suggestions/<suggestionId>/<mediaId>.png`).
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class ObjectStorage extends Context.Service<ObjectStorage, {
  readonly quota: (
    userId: string
  ) => Effect.Effect<{ readonly stored: number; readonly reserved: number; readonly limit: number }, StorageError>
  readonly put: (key: string, object: StoredObject) => Effect.Effect<void, StorageError>
  /** The object at `key`, or none. */
  readonly get: (key: string) => Effect.Effect<Option.Option<StoredObject>, StorageError>
  /** The size and media type of the object at `key`, or none, from Tide's key index. */
  readonly head: (key: string) => Effect.Effect<Option.Option<ObjectHead>, StorageError>
  /** The first bytes of the object at `key` (up to a MiB), or none: enough to tell what kind of file it is. */
  readonly peek: (key: string) => Effect.Effect<Option.Option<Uint8Array>, StorageError>
  /** Deletes the object at `key`; deleting one that isn't there succeeds. */
  readonly delete: (key: string) => Effect.Effect<void, StorageError>
  /**
   * The current owner’s published keys under this prefix, in key order.
   */
  readonly list: (
    prefix: string,
    options?: { readonly pageSize?: number | undefined }
  ) => Effect.Effect<ReadonlyArray<ListedObject>, StorageError>
  /**
   * The newest version of each of `owner`'s files, listed from Core rather than Tide's key index: what a reset
   * database still has.
   */
  readonly published: (owner: string) => Effect.Effect<ReadonlyArray<PublishedFile>, StorageError>
  /** The bytes of `owner`'s file, read by its Core id. */
  readonly read: (owner: string, file: PublishedFile) => Effect.Effect<StoredObject, StorageError>
  /** Points `key` at `file` again when the key index lost it; a key that still points somewhere is left alone. */
  readonly recover: (key: string, file: PublishedFile) => Effect.Effect<void, StorageError>
  /** Deletes every object whose key starts with `prefix` (a user's `users/<userId>/`); returns how many. */
  readonly deletePrefix: (prefix: string) => Effect.Effect<number, StorageError>
  /** Core's signed URL anyone holding it may download the object from, for five minutes. */
  readonly signedDownloadUrl: (key: string) => Effect.Effect<string, StorageError>
  /**
   * Reserves room in Core for a file that will be published at `key` and signs a PUT URL for each of its parts, so the
   * browser or agent sends the bytes straight to Core. A full quota fails with operation `quota`.
   */
  readonly reserveUpload: (
    key: string,
    file: { readonly contentType: string; readonly bytes: number; readonly sha256: string }
  ) => Effect.Effect<PendingUpload, StorageError>
  /** Publishes upload `id` once every part has arrived and points `key` at it. Repeating a publish is safe. */
  readonly publishUpload: (key: string, id: string) => Effect.Effect<Publication, StorageError>
  /** Releases upload `id` for `key`; one that already ended is left alone. Repeating an abort is safe. */
  readonly abortUpload: (key: string, id: string) => Effect.Effect<void, StorageError>
}>()("@envoyos/tide-server/ObjectStorage") {
  static readonly layer = (background: (owner: PrincipalId) => InstalledSession["Service"]) =>
    Layer.effect(
      ObjectStorage,
      Effect.gen(function*() {
        const db = yield* Database
        const config = yield* AppConfig
        const client = yield* HttpClient.HttpClient
        const run = <A, E>(
          key: string,
          operation: string,
          action: Effect.Effect<A, E, InstalledSession | Database | AppConfig | HttpClient.HttpClient>
        ) => Effect.gen(function*() {
          const session = yield* Effect.serviceOption(InstalledSession)
          const id = PrincipalId.make(toUUID(fromString(key.split("/")[1], "user")))
          if (
            Option.isSome(session) &&
            (session.value.grant || session.value.actor.kind !== "owner" || session.value.actor.id !== id)
          ) {
            return yield* new StorageError({ operation, cause: "owner" })
          }
          return yield* action.pipe(
            Effect.provideService(InstalledSession, Option.getOrElse(session, () => background(id))),
            Effect.provideService(Database, db),
            Effect.provideService(AppConfig, config),
            Effect.provideService(HttpClient.HttpClient, client),
            Effect.mapError((cause) =>
              cause instanceof StorageError
                ? cause
                : new StorageError({
                  operation: cause instanceof StorageFailure && cause.reason === "QuotaExceeded" ? "quota" : operation,
                  cause
                })
            )
          )
        })
        const usage = Effect.gen(function*() {
          const capacity = yield* observeStorage(Storage.capacity("files"))
          return { stored: capacity.used, reserved: capacity.reserved, limit: capacity.limit }
        })
        const lookup = Effect.fnUntraced(function*(key: string) {
          const [row] = yield* db.select().from(files).where(eq(files.key, key))
          return row
        })
        const put = (key: string, object: StoredObject) =>
          run(
            key,
            "put",
            Effect.gen(function*() {
              const previous = yield* lookup(key)
              const sha256 = createHash("sha256").update(object.body).digest("hex")
              const fingerprint = JSON.stringify([sha256, object.contentType, previous?.id])
              const capacity = yield* observeStorage(Storage.capacity("files"))
              const attempt = randomUUID()
              const pending = yield* db.transaction((tx) => Effect.gen(function*() {
                // Reuse only an identical interrupted write. A new version or a recreated key needs its own retry ID.
                const [item] = yield* tx.insert(fileWrites).values({ key, attempt, fingerprint }).onConflictDoUpdate({
                  target: fileWrites.key,
                  set: {
                    fingerprint,
                    attempt:
                      sql`case when ${fileWrites.fingerprint} = ${fingerprint} then ${fileWrites.attempt} else ${attempt}::uuid end`
                  }
                }).returning()
                if (item!.attempt === attempt) {
                  // The host retains earlier versions. An interrupted reservation already counts towards its quota.
                  if (capacity.used + capacity.reserved + object.body.length > capacity.limit) {
                    return yield* new StorageError({ operation: "quota", cause: "capacity" })
                  }
                }
                return item!.attempt
              }))
              const file = yield* observeStorage(write(key, object, pending, sha256, previous?.id))
              const values = { key, id: file.id, bytes: file.bytes, contentType: file.mediaType, sha256: file.sha256 }
              yield* db.transaction((tx) => Effect.gen(function*() {
                const [claimed] = yield* tx.delete(fileWrites).where(
                  and(eq(fileWrites.key, key), eq(fileWrites.attempt, pending))
                ).returning()
                if (!claimed) {
                  const [published] = yield* tx.select().from(files).where(
                    and(eq(files.key, key), eq(files.id, file.id))
                  )
                  if (published) return
                  return yield* new StorageError({ operation: "put", cause: "superseded" })
                }
                yield* tx.insert(files).values(values).onConflictDoUpdate({ target: files.key, set: values })
              }))
            })
          )
        const get = (key: string): Effect.Effect<Option.Option<StoredObject>, StorageError> =>
          run(
            key,
            "get",
            Effect.gen(function*() {
              const file = yield* lookup(key)
              return file ? Option.some(yield* observeStorage(read(file))) : Option.none<StoredObject>()
            })
          )
        const remove = (key: string) =>
          run(
            key,
            "delete",
            Effect.gen(function*() {
              const row = yield* lookup(key)
              if (row) {
                yield* observeStorage(Storage.remove("files", row.id))
                yield* db.delete(files).where(and(eq(files.key, key), eq(files.id, row.id)))
              }
              yield* db.delete(fileWrites).where(eq(fileWrites.key, key))
            })
          )
        const list = (prefix: string) =>
          run(
            prefix,
            "list",
            db.select({ key: files.key, bytes: files.bytes }).from(files).where(
              sql`starts_with(${files.key},${prefix})`
            )
              .orderBy(files.key)
          )
        const published = (owner: string) =>
          run(
            "users/" + owner,
            "list",
            Effect.gen(function*() {
              const newest = new Map<string, PublishedFile & { readonly version: number }>()
              let cursor: string | undefined
              do {
                const page = yield* observeStorage(
                  Storage.list("files", { limit: 200, ...(cursor === undefined ? {} : { cursor }) })
                )
                for (const item of page.items) {
                  if ((newest.get(item.rootId)?.version ?? 0) >= item.version) continue
                  const { bytes, id, mediaType, name, sha256, version } = item
                  newest.set(item.rootId, { id, name, bytes, sha256, contentType: mediaType, version })
                }
                cursor = page.next ?? undefined
              } while (cursor !== undefined)
              return [...newest.values()].map(({ version: _version, ...file }) => file)
            })
          )
        return ObjectStorage.of({
          put,
          get,
          delete: remove,
          list,
          published,
          read: (owner, file) => run("users/" + owner, "get", observeStorage(read(file))),
          recover: (key, file) =>
            run(
              key,
              "put",
              db.insert(files).values({
                key,
                id: file.id,
                bytes: file.bytes,
                contentType: file.contentType,
                sha256: file.sha256
              }).onConflictDoNothing()
            ),
          head: (key) =>
            run(
              key,
              "get",
              lookup(key).pipe(
                Effect.map((row) =>
                  row ? Option.some({ bytes: row.bytes, contentType: row.contentType }) : Option.none<ObjectHead>()
                )
              )
            ),
          peek: (key) =>
            run(
              key,
              "get",
              Effect.gen(function*() {
                const row = yield* lookup(key)
                if (!row) return Option.none<Uint8Array>()
                const part = yield* observeStorage(Storage.readPart("files", row.id, 0))
                return Option.some<Uint8Array>(part.body)
              })
            ),
          quota: (user) => run("users/" + user, "quota", usage),
          deletePrefix: (prefix) =>
            Effect.gen(function*() {
              const rows = yield* list(prefix)
              yield* Effect.forEach(rows, (row) => remove(row.key), { discard: true })
              return rows.length
            }),
          signedDownloadUrl: (key) =>
            run(
              key,
              "download",
              Effect.gen(function*() {
                const row = yield* lookup(key)
                if (!row) return yield* new StorageError({ operation: "download", cause: "missing" })
                return (yield* observeStorage(Storage.download("files", row.id))).url
              })
            ),
          reserveUpload: (key, file) =>
            run(
              key,
              "upload",
              Effect.gen(function*() {
                // The key names one image, so it is the retry key: asking again resumes the same reservation.
                const upload = yield* observeStorage(Storage.reserve("files", {
                  key,
                  name: key.split("/").at(-1)!,
                  mediaType: file.contentType,
                  bytes: file.bytes,
                  sha256: file.sha256
                }))
                const count = Math.max(1, Math.ceil(file.bytes / upload.partSize))
                const [first, ...rest] = yield* Effect.forEach(
                  Array.from({ length: count }, (_, index) => index + 1),
                  (part) => observeStorage(Storage.sign("files", upload.id, part)).pipe(Effect.map(({ url }) => url)),
                  { concurrency: count }
                )
                const signedUntil = (yield* Clock.currentTimeMillis) + Duration.toMillis(PART_URL_TTL)
                return {
                  id: upload.id,
                  parts: [first!, ...rest],
                  partSize: upload.partSize,
                  expiresAt: Math.min(upload.expiresAt, signedUntil)
                }
              })
            ),
          publishUpload: (key, id) =>
            run(
              key,
              "upload",
              Effect.gen(function*() {
                const published = yield* lookup(key)
                if (published) return { _tag: "Published", bytes: published.bytes, contentType: published.contentType }
                const outcome = yield* observeStorage(Storage.publish("files", id)).pipe(
                  Effect.map((file) => ({ _tag: "Published" as const, file })),
                  Effect.catchTag("UploadRejected", () => Effect.succeed({ _tag: "Rejected" as const })),
                  Effect.catchIf(
                    (error): error is StorageFailure => error instanceof StorageFailure && error.reason in unpublished,
                    (error) => Effect.succeed({ _tag: unpublished[error.reason as keyof typeof unpublished] })
                  )
                )
                if (outcome._tag !== "Published") return outcome
                const { file } = outcome
                const values = { key, id: file.id, bytes: file.bytes, contentType: file.mediaType, sha256: file.sha256 }
                yield* db.insert(files).values(values).onConflictDoUpdate({ target: files.key, set: values })
                return { _tag: "Published", bytes: file.bytes, contentType: file.mediaType }
              })
            ),
          abortUpload: (key, id) =>
            run(
              key,
              "delete",
              observeStorage(Storage.abort("files", id)).pipe(
                // An upload that already ended (published, rejected or expired) holds nothing to release.
                Effect.catchIf(
                  (error) => error instanceof StorageFailure && error.reason === "Conflict",
                  () => Effect.void
                )
              )
            )
        })
      })
    )
}
