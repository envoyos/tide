import { inject } from "@effect/vitest"
import { database } from "@envoyos/runtime/Database"
import type { ObjectId } from "@envoyos/sdk/Identifiers"
import { StorageFailure } from "@envoyos/sdk/Storage"
import type { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Clock, ConfigProvider, Context, Effect, Layer, Option } from "effect"
import { createHash } from "node:crypto"
import { Database } from "../../src/platform/db/Database.ts"
import { ObjectStorage, StorageError, type StoredObject } from "../../src/platform/storage/ObjectStorage.ts"

const settings = ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: inject("tideConnection") }))
export const TestDatabase = Database.layer.pipe(Layer.provideMerge(database), Layer.provide(settings))

export class StorageLimits extends Context.Service<StorageLimits, Map<string, number>>()("tide/test/StorageLimits") {}

/** Set `down` to answer every storage call as Core does in an outage; set it back before the test ends. */
export class StorageOutage extends Context.Service<StorageOutage, { down: boolean }>()("tide/test/StorageOutage") {}

/** What a browser does with a `MediaUpload`: PUT the file to Core's signed part URLs. */
export class StagedUploads extends Context.Service<StagedUploads, {
  readonly send: (upload: MediaUpload, body: Uint8Array) => Effect.Effect<void>
}>()("tide/test/StagedUploads") {}

/** The file's SHA-256 in lowercase hex, as an uploader declares it. */
export const sha256Of = (body: Uint8Array) => createHash("sha256").update(body).digest("hex")

/** The key an upload publishes to. */
export const keyOfUpload = (upload: MediaUpload) => decodeURIComponent(new URL(upload.parts[0]).pathname.split("/")[2]!)

const PART_SIZE = 5 * 1024 ** 2

export const TestObjectStorage = Layer.syncContext(() => {
  const outage = { down: false }
  const reachable = (operation: string) =>
    outage.down
      ? Effect.fail(new StorageError({ operation, cause: new StorageFailure({ reason: "Unavailable" }) }))
      : Effect.void
  const limits = new Map<string, number>()
  const objects = new Map<string, StoredObject>()
  // Core's uploads, by the key they publish to: what was declared, and the bytes sent so far.
  const uploads = new Map<string, { contentType: string; bytes: number; sha256: string; body?: Uint8Array }>()
  const quota = (owner: string) => {
    const prefix = "users/" + owner + "/"
    let stored = 0
    let reserved = 0
    for (const [key, item] of objects) if (key.startsWith(prefix)) stored += item.body.length
    for (const [key, upload] of uploads) if (key.startsWith(prefix)) reserved += upload.bytes
    return { stored, reserved, limit: limits.get(owner) ?? 1_000_000_000 }
  }
  const fits = (key: string, bytes: number) => {
    const { stored, reserved, limit } = quota(key.split("/")[1]!)
    return stored + reserved + bytes - (objects.get(key)?.body.length ?? 0) - (uploads.get(key)?.bytes ?? 0) <= limit
  }
  const remove = (key: string) => {
    objects.delete(key)
    uploads.delete(key)
  }
  const put = Effect.fnUntraced(function*(key: string, object: StoredObject) {
    yield* reachable("put")
    if (!fits(key, object.body.length)) return yield* new StorageError({ operation: "quota", cause: "capacity" })
    objects.set(key, object)
  })
  const url = (key: string) => "https://files.test/" + key
  const list = (prefix: string) => Array.from(objects.keys()).filter((key) => key.startsWith(prefix)).sort()
  const head = (key: string) =>
    Option.map(Option.fromNullishOr(objects.get(key)), (item) => ({
      bytes: item.body.length,
      contentType: item.contentType
    }))
  return Context.make(StorageLimits, limits).pipe(
    Context.add(StorageOutage, outage),
    Context.add(StagedUploads, {
      send: (upload, body) =>
        Effect.sync(() => {
          const pending = uploads.get(keyOfUpload(upload))
          if (pending) pending.body = body
        })
    }),
    Context.add(ObjectStorage, {
      quota: (owner) => Effect.sync(() => quota(owner)),
      put,
      get: (key) => reachable("get").pipe(Effect.andThen(Effect.sync(() => Option.fromNullishOr(objects.get(key))))),
      head: (key) => reachable("get").pipe(Effect.andThen(Effect.sync(() => head(key)))),
      peek: (key) =>
        reachable("get").pipe(
          Effect.andThen(Effect.sync(() => Option.map(Option.fromNullishOr(objects.get(key)), (item) => item.body)))
        ),
      delete: (key) => reachable("delete").pipe(Effect.andThen(Effect.sync(() => remove(key)))),
      list: (prefix) => Effect.sync(() => list(prefix).map((key) => ({ key, bytes: objects.get(key)!.body.length }))),
      // Core's id for an object is its first key here.
      published: (owner) =>
        Effect.sync(() =>
          list("users/" + owner + "/").map((key) => {
            const { body, contentType } = objects.get(key)!
            return { id: key as ObjectId, name: key.split("/").at(-1)!, bytes: body.length, sha256: "", contentType }
          })
        ),
      read: (_owner, file) =>
        Effect.fromNullishOr(objects.get(file.id)).pipe(
          Effect.mapError(() => new StorageError({ operation: "get", cause: "missing" }))
        ),
      recover: (key, file) =>
        Effect.sync(() => {
          const object = objects.get(file.id)
          if (!objects.has(key) && object !== undefined) objects.set(key, object)
        }),
      deletePrefix: (prefix) =>
        Effect.sync(() => {
          const keys = list(prefix)
          keys.forEach(remove)
          return keys.length
        }),
      signedDownloadUrl: (key) => reachable("download").pipe(Effect.as(url(key))),
      reserveUpload: Effect.fnUntraced(function*(key, file) {
        yield* reachable("upload")
        if (!fits(key, file.bytes)) return yield* new StorageError({ operation: "quota", cause: "capacity" })
        uploads.set(key, { ...file })
        const part = (n: number) => "https://files.test/uploads/" + encodeURIComponent(key) + "/" + n
        const rest = Array.from({ length: Math.ceil(file.bytes / PART_SIZE) - 1 }, (_, index) => part(index + 2))
        return {
          id: "upload:" + key,
          parts: [part(1), ...rest] as const,
          partSize: PART_SIZE,
          expiresAt: (yield* Clock.currentTimeMillis) + 300_000
        }
      }),
      publishUpload: Effect.fnUntraced(function*(key) {
        yield* reachable("upload")
        const published = head(key)
        if (Option.isSome(published)) return { _tag: "Published" as const, ...published.value }
        const upload = uploads.get(key)
        if (upload?.body === undefined) return { _tag: "Missing" as const }
        uploads.delete(key)
        if (upload.body.length !== upload.bytes || sha256Of(upload.body) !== upload.sha256) {
          return { _tag: "Rejected" as const }
        }
        objects.set(key, { body: upload.body, contentType: upload.contentType })
        return { _tag: "Published" as const, bytes: upload.bytes, contentType: upload.contentType }
      }),
      abortUpload: (key) => reachable("delete").pipe(Effect.andThen(Effect.sync(() => uploads.delete(key))))
    })
  )
})
