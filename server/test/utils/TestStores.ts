import { inject } from "@effect/vitest"
import { database } from "@envoyos/runtime/Database"
import type { ObjectId } from "@envoyos/sdk/Identifiers"
import { StorageFailure } from "@envoyos/sdk/Storage"
import { ConfigProvider, Context, Effect, Layer, Option } from "effect"
import { Database } from "../../src/platform/db/Database.ts"
import { ObjectStorage, StorageError, type StoredObject } from "../../src/platform/storage/ObjectStorage.ts"

const settings = ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: inject("tideConnection") }))
export const TestDatabase = Database.layer.pipe(Layer.provideMerge(database), Layer.provide(settings))

export class StorageLimits extends Context.Service<StorageLimits, Map<string, number>>()("tide/test/StorageLimits") {}

/** Set `down` to answer every storage call as Core does in an outage; set it back before the test ends. */
export class StorageOutage extends Context.Service<StorageOutage, { down: boolean }>()("tide/test/StorageOutage") {}

export const TestObjectStorage = Layer.syncContext(() => {
  const outage = { down: false }
  const reachable = (operation: string) =>
    outage.down
      ? Effect.fail(new StorageError({ operation, cause: new StorageFailure({ reason: "Unavailable" }) }))
      : Effect.void
  const limits = new Map<string, number>()
  const objects = new Map<string, StoredObject>()
  const reservations = new Map<string, number>()
  const quota = (owner: string) => {
    const prefix = "users/" + owner + "/"
    let stored = 0
    let reserved = 0
    for (const [key, item] of objects) {
      if (key.startsWith(prefix) && !key.endsWith(".pending")) stored += item.body.length
    }
    for (const [key, bytes] of reservations) if (key.startsWith(prefix)) reserved += bytes
    return { stored, reserved, limit: limits.get(owner) ?? 1_000_000_000 }
  }
  const fits = (key: string, bytes: number) => {
    const { stored, reserved, limit } = quota(key.split("/")[1]!)
    return stored + reserved + bytes - (objects.get(key)?.body.length ?? 0) - (reservations.get(key) ?? 0) <= limit
  }
  const remove = (key: string) => {
    objects.delete(key)
    objects.delete(key + ".pending")
    reservations.delete(key)
  }
  const put = Effect.fnUntraced(function*(key: string, object: StoredObject) {
    yield* reachable("put")
    if (!key.endsWith(".pending") && !fits(key, object.body.length)) {
      return yield* new StorageError({ operation: "quota", cause: "capacity" })
    }
    objects.set(key, object)
  })
  const url = (key: string) => "https://files.test/" + key
  const list = (prefix: string) => Array.from(objects.keys()).filter((key) => key.startsWith(prefix)).sort()
  return Context.make(StorageLimits, limits).pipe(
    Context.add(StorageOutage, outage),
    Context.add(ObjectStorage, {
      quota: (owner) => Effect.sync(() => quota(owner)),
      put,
      get: (key) => reachable("get").pipe(Effect.andThen(Effect.sync(() => Option.fromNullishOr(objects.get(key))))),
      head: (key) =>
        Effect.sync(() =>
          Option.map(Option.fromNullishOr(objects.get(key)), (item) => ({
            bytes: item.body.length,
            contentType: item.contentType
          }))
        ),
      delete: (key) => reachable("delete").pipe(Effect.andThen(Effect.sync(() => remove(key)))),
      list: (prefix) => Effect.sync(() => list(prefix).map((key) => ({ key, bytes: objects.get(key)!.body.length }))),
      // Core's id for an object is its first key here.
      published: (owner) =>
        Effect.sync(() =>
          list("users/" + owner + "/").filter((key) => !key.endsWith(".pending")).map((key) => {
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
      signedUploadUrl: Effect.fnUntraced(function*(key, _type, _seconds, bytes) {
        yield* reachable("upload")
        if (!fits(key, bytes)) return yield* new StorageError({ operation: "quota", cause: "capacity" })
        reservations.set(key, bytes)
        return url(key + ".pending")
      }),
      confirmUpload: (key, object) =>
        put(key, object).pipe(Effect.tap(() =>
          Effect.sync(() => {
            objects.delete(key + ".pending")
            reservations.delete(key)
          })
        ))
    })
  )
})

export const keyOfSignedUrl = (url: string) => decodeURIComponent(new URL(url).pathname.slice(1))
