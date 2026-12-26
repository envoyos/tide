// Tide's shipped stores over test-only edges: the migrated PostgreSQL from `Postgres.ts`, and Core's file
// collections in memory, so the quota and upload rules under test are the ones Tide ships.
import { inject } from "@effect/vitest"
import { database } from "@envoyos/runtime/Database"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { InstallationId, ObjectId, type PrincipalId } from "@envoyos/sdk/Identifiers"
import { Reservation } from "@envoyos/sdk/Storage"
import type { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Clock, ConfigProvider, Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { TestClock } from "effect/testing"
import { createHash, randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { AppConfig } from "../../src/config/AppConfig.ts"
import { Database } from "../../src/platform/db/Database.ts"
import { ObjectStorage } from "../../src/platform/storage/ObjectStorage.ts"
import { TestHttp } from "./TestHttp.ts"

const settings = ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: inject("tideConnection") }))
// The pool keeps real time. On the test's clock it would check its idle connections once a minute of every jump: a
// test that moves on three months would wait seconds for it.
const realTime = Layer.effect(Clock.Clock, TestClock.withLive(Clock.Clock))
export const TestDatabase = Database.layer.pipe(
  Layer.provideMerge(database.pipe(Layer.provide(realTime))),
  Layer.provide(settings)
)

/**
 * Runs `use` with a superuser SQL client, for setup the `app` role may not do, such as a trigger that injects a
 * fault. The code under test still runs as `app`.
 */
export const asSuperuser = <A, E>(use: (sql: SqlClient.SqlClient) => Effect.Effect<A, E>) =>
  Effect.gen(function*() {
    return yield* use(yield* SqlClient.SqlClient)
  }).pipe(
    Effect.provide(
      // Fresh: the memoized `database` would hand back the test's own `app` connection.
      Layer.fresh(database).pipe(
        Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: inject("tideOwnerConnection") })))
      )
    )
  )

/** Core's file limit in bytes, by Tide user id. A user without one gets a gigabyte. */
export class StorageLimits extends Context.Service<StorageLimits, Map<string, number>>()("tide/test/StorageLimits") {}

/** Set `down` to answer every storage call as Core does in an outage; set it back before the test ends. */
export class StorageOutage extends Context.Service<StorageOutage, { down: boolean }>()("tide/test/StorageOutage") {}

/** Core's file service, as a browser or a job reaches it. */
export class CoreFiles extends Context.Service<CoreFiles, {
  /** What a browser does with a `MediaUpload`: PUT the file to Core's signed part URLs. */
  readonly send: (upload: MediaUpload, body: Uint8Array) => Effect.Effect<void>
  /** What a browser gets from a signed download URL, or none for a URL Core never signed. */
  readonly download: (url: string) => Effect.Effect<Option.Option<Uint8Array>>
  /** Core's storage calls for `owner`, for a test that provides its own `InstalledSession`. */
  readonly session: (owner: PrincipalId) => InstalledSession["Service"]
}>()("tide/test/CoreFiles") {}

/** The file's SHA-256 in lowercase hex, as an uploader declares it. */
export const sha256Of = (body: Uint8Array) => createHash("sha256").update(body).digest("hex")

const PART_SIZE = 5 * 1024 ** 2
const PART_URL = "https://core.test/uploads/"
const DOWNLOAD_URL = "https://core.test/files/"

interface Version {
  readonly owner: string
  readonly id: ObjectId
  readonly rootId: ObjectId
  readonly version: number
  readonly createdAt: number
  readonly name: string
  readonly mediaType: string
  readonly sha256: string
  readonly body: Buffer
}

interface Transfer {
  readonly owner: string
  readonly id: string
  readonly reservation: typeof Reservation.Type
  readonly expiresAt: number
  readonly parts: Map<number, Buffer>
  published?: Version
  aborted?: boolean
}

const Id = Schema.Struct({ id: Schema.String })
const Read = Schema.Struct({
  id: Schema.String,
  offset: Schema.optionalKey(Schema.Int),
  download: Schema.optionalKey(Schema.Boolean)
})
const Write = Schema.Struct({
  id: Schema.String,
  number: Schema.optionalKey(Schema.Int),
  body: Schema.optionalKey(Schema.String),
  abort: Schema.optionalKey(Schema.Boolean)
})

const fileOf = (version: Version) => ({
  id: version.id,
  name: version.name,
  mediaType: version.mediaType,
  bytes: version.body.length,
  sha256: version.sha256,
  version: version.version
})

const core = Layer.syncContext(() => {
  const limits = new Map<string, number>()
  const outage = { down: false }
  const versions = new Map<string, Version>()
  const transfers = new Map<string, Transfer>()

  // Each owner has their own collection: their published versions, and transfers holding room until they end.
  const operate = Effect.fnUntraced(function*(owner: string, operation: string, payload: Schema.Json) {
    const now = yield* Clock.currentTimeMillis
    const owned = Array.from(versions.values()).filter((version) => version.owner === owner)
    const open = Array.from(transfers.values()).filter((transfer) =>
      transfer.owner === owner && !transfer.published && !transfer.aborted && transfer.expiresAt > now
    )
    const used = owned.reduce((bytes, version) => bytes + version.body.length, 0)
    const reserved = open.reduce((bytes, transfer) => bytes + transfer.reservation.bytes, 0)
    const versionOf = (id: string) => Option.filter(Option.fromNullishOr(versions.get(id)), (v) => v.owner === owner)
    const transferOf = (id: string) =>
      Option.filter(Option.fromNullishOr(transfers.get(id)), (transfer) => transfer.owner === owner)
    const stateOf = (transfer: Transfer) => ({
      id: transfer.id,
      objectId: transfer.published?.id ?? transfer.id,
      partSize: PART_SIZE,
      bytes: transfer.reservation.bytes,
      sha256: transfer.reservation.sha256,
      expiresAt: transfer.expiresAt,
      state: transfer.published ? "completed" : transfer.aborted ? "aborted" : "pending",
      received: Array.from(transfer.parts.keys())
    })

    switch (operation) {
      case "storage.objects.read": {
        if ((payload as Record<string, Schema.Json>).capacity) {
          return { used, reserved, retained: 0, limit: limits.get(fromUUID(owner, "user")) ?? 1_000_000_000 }
        }
        const input = Schema.decodeUnknownSync(Read)(payload)
        const version = versionOf(input.id)
        if (Option.isNone(version)) return { storageFailure: "Invalid" }
        const { body, id, sha256 } = version.value
        if (input.download) return { url: DOWNLOAD_URL + id, bytes: body.length, sha256 }
        const offset = input.offset ?? 0
        return { body: body.subarray(offset, offset + PART_SIZE).toString("base64"), sha256, bytes: body.length }
      }
      case "storage.objects.list": {
        const items = owned.reverse().map((version) => ({
          ...fileOf(version),
          rootId: version.rootId,
          createdAt: version.createdAt
        }))
        return { items, next: null }
      }
      case "storage.objects.reserve": {
        const reservation = Schema.decodeUnknownSync(Reservation)(payload)
        const resumed = Array.from(transfers.values()).find((transfer) =>
          transfer.owner === owner && transfer.reservation.key === reservation.key && !transfer.aborted &&
          transfer.expiresAt > now
        )
        if (resumed) return stateOf(resumed)
        const limit = limits.get(fromUUID(owner, "user")) ?? 1_000_000_000
        if (used + reserved + reservation.bytes > limit) return { storageFailure: "QuotaExceeded" }
        const transfer = { owner, id: randomUUID(), reservation, expiresAt: now + 86_400_000, parts: new Map() }
        transfers.set(transfer.id, transfer)
        return stateOf(transfer)
      }
      case "storage.objects.write": {
        const input = Schema.decodeUnknownSync(Write)(payload)
        const transfer = transferOf(input.id)
        if (Option.isNone(transfer)) return { storageFailure: "Invalid" }
        if (input.abort) {
          if (transfer.value.published) return { storageFailure: "Conflict" }
          transfer.value.aborted = true
          return true
        }
        if (input.body === undefined) return { url: PART_URL + input.id + "/" + input.number }
        transfer.value.parts.set(1, Buffer.from(input.body, "base64"))
        return true
      }
      case "storage.objects.publish": {
        const found = transferOf(Schema.decodeUnknownSync(Id)(payload).id)
        if (Option.isNone(found) || found.value.aborted) return { storageFailure: "Invalid" }
        const transfer = found.value
        if (transfer.published) return fileOf(transfer.published)
        if (transfer.expiresAt <= now) return { storageFailure: "Expired" }

        const { name, mediaType, bytes, sha256, previousId } = transfer.reservation
        const count = Math.max(1, Math.ceil(bytes / PART_SIZE))
        if (transfer.parts.size < count) return { storageFailure: "Incomplete" }
        const body = Buffer.concat(Array.from({ length: count }, (_, index) => transfer.parts.get(index + 1)!))
        if (body.length !== bytes || sha256Of(body) !== sha256) {
          transfer.aborted = true
          return { rejected: true }
        }

        const previous = previousId === undefined ? Option.none() : versionOf(previousId)
        if (Option.isSome(previous)) versions.delete(previous.value.id)
        const id = ObjectId.make(randomUUID())
        const version = {
          owner,
          id,
          rootId: Option.isSome(previous) ? previous.value.rootId : id,
          version: Option.isSome(previous) ? previous.value.version + 1 : 1,
          createdAt: now,
          name,
          mediaType,
          sha256,
          body
        }
        versions.set(id, version)
        transfer.published = version
        return fileOf(version)
      }
      case "storage.objects.delete": {
        const version = versionOf(Schema.decodeUnknownSync(Id)(payload).id)
        if (Option.isSome(version)) versions.delete(version.value.id)
        return true
      }
      default:
        return yield* Effect.die(new Error("CoreFiles: unexpected " + operation))
    }
  })

  const session = (owner: PrincipalId) =>
    InstalledSession.of({
      installation: InstallationId.make(owner),
      actor: { kind: "owner", id: owner, fresh: false },
      name: "Tide",
      revision: 1,
      csrf: "",
      check: () => Effect.die(new Error("CoreFiles: unexpected check")),
      invoke: (operation, resource, payload) => {
        if (resource !== "files") return Effect.die(new Error("CoreFiles: unexpected resource " + resource))
        if (outage.down) return Effect.succeed({ storageFailure: "Unavailable" })
        return operate(owner, operation, payload)
      }
    })

  return Context.make(StorageLimits, limits).pipe(
    Context.add(StorageOutage, outage),
    Context.add(CoreFiles, {
      session,
      send: (upload, body) =>
        Effect.sync(() => {
          for (const [index, url] of upload.parts.entries()) {
            const [id, number] = url.slice(PART_URL.length).split("/")
            const offset = index * upload.partSize
            transfers.get(id!)?.parts.set(Number(number), Buffer.from(body.subarray(offset, offset + upload.partSize)))
          }
        }),
      download: (url) =>
        Effect.sync(() =>
          url.startsWith(DOWNLOAD_URL)
            ? Option.map(Option.fromNullishOr(versions.get(url.slice(DOWNLOAD_URL.length))), (v) => v.body)
            : Option.none()
        )
    })
  )
})

export const TestObjectStorage = Layer.unwrap(Effect.map(CoreFiles, ({ session }) => ObjectStorage.layer(session)))
  .pipe(
    Layer.provideMerge(core),
    Layer.provide([
      TestDatabase,
      TestHttp,
      AppConfig.layer("https://tide.os.localhost", "https://mcp.os.localhost/mcp")
    ])
  )
