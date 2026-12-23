/**
 * Logical Tide keys resolve to immutable EnvoyOS file versions.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import * as Storage from "@envoyos/runtime/Storage"
import { type ObjectId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { StorageFailure } from "@envoyos/sdk/Storage"
import { and, eq, gt, isNotNull, sql } from "drizzle-orm"
import { Clock, Context, Effect, Layer, Option } from "effect"
import { HttpClient } from "effect/http"
import { createHash, randomUUID } from "node:crypto"
import { fromString, toUUID } from "typeid-js"
import { capabilities } from "../Capabilities.ts"

import { AppConfig } from "../../config/AppConfig.ts"
import { Database } from "../db/Database.ts"
import { read, write } from "./Bytes.ts"
import { StorageError } from "./StorageError.ts"
import { files, fileWrites, transfers } from "./tables.ts"
import { stagedBytes, ticket } from "./Ticket.ts"

export { StorageError }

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
  /** The size and media type of the object at `key`, or none: to confirm an upload made through a signed URL. */
  readonly head: (key: string) => Effect.Effect<Option.Option<ObjectHead>, StorageError>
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
  /** A URL anyone holding it may download the object from, for `seconds`. */
  readonly signedDownloadUrl: (key: string, seconds: number) => Effect.Effect<string, StorageError>
  /** Reserve the declared length and sign only a temporary key, never the published object. */
  readonly signedUploadUrl: (
    key: string,
    contentType: string,
    seconds: number,
    bytes: number
  ) => Effect.Effect<string, StorageError>
  readonly confirmUpload: (key: string, object: StoredObject) => Effect.Effect<void, StorageError>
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
          return {
            stored: capacity.used,
            reserved: capacity.reserved + (yield* stagedBytes(db)),
            limit: capacity.limit
          }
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
                  if (
                    capacity.used + capacity.reserved + (yield* stagedBytes(tx, key)) + object.body.length >
                    capacity.limit
                  ) {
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
                yield* tx.delete(transfers).where(eq(transfers.key, key))
              }))
            })
          )
        const get = (key: string): Effect.Effect<Option.Option<StoredObject>, StorageError> =>
          run(
            key,
            "get",
            Effect.gen(function*() {
              if (key.endsWith(".pending")) {
                const [item] = yield* db.select().from(transfers).where(
                  and(
                    eq(transfers.key, key.slice(0, -8)),
                    eq(transfers.upload, 1),
                    isNotNull(transfers.body),
                    gt(transfers.expires, yield* Clock.currentTimeMillis)
                  )
                )
                return item?.body
                  ? Option.some({ body: Buffer.from(item.body, "base64"), contentType: item.contentType })
                  : Option.none<StoredObject>()
              }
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
              yield* db.delete(transfers).where(eq(transfers.key, key))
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
            get(key).pipe(
              Effect.map(Option.map((item) => ({ bytes: item.body.length, contentType: item.contentType })))
            ),
          quota: (user) => run("users/" + user, "quota", usage),
          deletePrefix: (prefix) =>
            Effect.gen(function*() {
              const rows = yield* list(prefix)
              yield* Effect.forEach(rows, (row) => remove(row.key), { discard: true })
              return rows.length
            }),
          signedDownloadUrl: (key, seconds) => run(key, "download", ticket(key, seconds)),
          signedUploadUrl: (key, contentType, seconds, bytes) =>
            run(
              key,
              "upload",
              Effect.gen(function*() {
                const capacity = yield* observeStorage(Storage.capacity("files"))
                const available = capacity.limit - capacity.used - capacity.reserved
                return yield* ticket(key, seconds, { contentType, bytes, available })
              })
            ),
          confirmUpload: put
        })
      })
    )
}
