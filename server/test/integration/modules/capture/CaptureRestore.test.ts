import { assert, describe, layer } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { Reservation } from "@envoyos/sdk/Storage"
import { DeviceId, type UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as TestClock from "effect/testing/TestClock"
import { createHash, randomUUID } from "node:crypto"
import { gzipSync } from "node:zlib"
import { CaptureParsing } from "../../../../src/modules/capture/CaptureParsing.ts"
import { CaptureRestore, RestoreNeedsDevice } from "../../../../src/modules/capture/CaptureRestore.ts"
import { Captures } from "../../../../src/modules/capture/Captures.ts"
import { captures } from "../../../../src/modules/capture/tables.ts"
import { posts } from "../../../../src/modules/posts/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { files } from "../../../../src/platform/storage/tables.ts"
import { captureIdAt, responseRecord, upload } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { drain } from "../../../utils/TestWork.ts"

const uploader = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")
const restorer = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe70")

const DECEMBER_10 = Date.UTC(2026, 11, 10, 9)

// Core's files for one owner, in memory, behind the real `ObjectStorage`: Tide's key index is its own table.
const coreStorage = () => {
  const stored = new Map<string, { readonly name: string; readonly mediaType: string; readonly body: Buffer }>()
  const pending = new Map<string, typeof Reservation.Type & { body?: Buffer }>()
  const sha256 = (body: Buffer) => createHash("sha256").update(body).digest("hex")
  const invoke = (operation: string, _resource: string, payload: Schema.Json): Effect.Effect<Schema.Json> =>
    Effect.sync((): Schema.Json => {
      const input = payload as Record<string, never>
      switch (operation) {
        case "storage.objects.read": {
          if ("capacity" in input) return { used: 0, reserved: 0, retained: 0, limit: 1_000_000_000 }
          const { body } = stored.get(input.id)!
          return { body: body.subarray(input.offset).toString("base64"), sha256: sha256(body), bytes: body.length }
        }
        case "storage.objects.reserve": {
          const id = randomUUID()
          pending.set(id, Schema.decodeUnknownSync(Reservation)(payload))
          const { bytes } = pending.get(id)!
          const transfer = { partSize: bytes, expiresAt: Date.now() + 60_000, state: "pending", received: [] }
          return { id, objectId: id, bytes, sha256: pending.get(id)!.sha256, ...transfer }
        }
        case "storage.objects.write":
          pending.get(input.id)!.body = Buffer.from(input.body, "base64")
          return true
        case "storage.objects.publish": {
          const { body, mediaType, name } = pending.get(input.id)!
          stored.set(input.id, { name, mediaType, body: body! })
          return { id: input.id, name, mediaType, bytes: body!.length, sha256: sha256(body!), version: 1 }
        }
        case "storage.objects.list":
          return {
            items: [...stored].map(([id, { body, mediaType, name }]) => ({
              id,
              name,
              mediaType,
              bytes: body.length,
              sha256: sha256(body),
              version: 1,
              rootId: id,
              createdAt: 0
            })),
            next: null
          }
        default:
          return assert.fail(operation)
      }
    })
  return ObjectStorage.layer((owner) =>
    InstalledSession.of({
      installation: InstallationId.make(randomUUID()),
      actor: { kind: "owner", id: PrincipalId.make(owner), fresh: false },
      name: "Tide",
      revision: 1,
      csrf: "",
      check: () => Effect.fail(new AccessDenied()),
      invoke
    })
  )
}

layer(TestFeatures)("CaptureRestore", (it) => {
  describe("restore", () => {
    it.effect("a batch stored with no row: a stored row like receiving made, flagged restored", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, uploader, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        const [received] = yield* db.delete(captures).where(eq(captures.id, receipt.captureId))
          .returning()

        yield* TestClock.adjust("1 minute")
        const now = yield* DateTime.now

        const report = yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: false })
        const [restored] = yield* db.select().from(captures).where(eq(captures.userId, user.id))

        assert.deepStrictEqual(report, { objects: 1, present: 0, restored: 1, copied: 0, broken: [] })
        // Its parse asked for with the row.
        assert.strictEqual(yield* drain(user.id, "capture.parse"), 1)
        assert.deepStrictEqual(restored, {
          ...received!,
          dropped: 0,
          refused: 0,
          quarantined: 0,
          status: "stored",
          parsedAt: null,
          parserVersion: null,
          error: null,
          attributed: false,
          accountIds: [],
          capturedFrom: null,
          capturedTo: null,
          flags: ["restored"],
          dispatchedAt: now
        })
      }))

    it.effect("a reset database: the batch found in Core storage, its row and key back", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const storage = yield* ObjectStorage.pipe(Effect.provide(Layer.fresh(coreStorage())))
        const key = `users/${user.id}/captures/2026-12-10/${captureIdAt(DECEMBER_10)}.json.gz`
        const body = gzipSync(JSON.stringify({
          batchId: randomUUID(),
          extension: "0.1.0-test",
          deviceId: uploader,
          receivedAt: DECEMBER_10,
          records: [responseRecord("HomeTimeline")]
        }))
        yield* storage.put(key, { body, contentType: "application/gzip" })
        // The reset: Tide's key index is gone with its captures; Core still has the file.
        yield* db.delete(files).where(eq(files.key, key))

        const report = yield* Effect.gen(function*() {
          return yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: false })
        }).pipe(
          Effect.provide(Layer.fresh(CaptureRestore.layer).pipe(Layer.provide(Layer.succeed(ObjectStorage, storage))))
        )
        const [row] = yield* db.select().from(captures).where(eq(captures.userId, user.id))

        assert.deepStrictEqual(report, { objects: 1, present: 0, restored: 1, copied: 0, broken: [] })
        assert.deepStrictEqual(
          [row?.storageKey, Option.map(yield* storage.get(key), (object) => Buffer.from(object.body).equals(body))],
          [key, Option.some(true)]
        )
      }))

    it.effect("restored again: nothing more", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, uploader, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        yield* db.delete(captures).where(eq(captures.id, receipt.captureId))
        yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: false })

        const report = yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: false })

        assert.deepStrictEqual(report, { objects: 1, present: 1, restored: 0, copied: 0, broken: [] })
      }))

    it.effect("a dry run: the same counts, nothing written", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, uploader, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        yield* db.delete(captures).where(eq(captures.id, receipt.captureId))

        const report = yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: true })
        const rows = yield* db.select().from(captures).where(eq(captures.userId, user.id))

        assert.deepStrictEqual([report, rows], [{ objects: 1, present: 0, restored: 1, copied: 0, broken: [] }, []])
      }))

    it.effect("a batch stored before batches named their device, no device given: RestoreNeedsDevice, nothing written", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        yield* storage.put(`users/${user.id}/captures/2026-12-10/${captureIdAt(DECEMBER_10)}.json.gz`, {
          body: upload([responseRecord("HomeTimeline")]),
          contentType: "application/gzip"
        })

        const error = yield* Effect.flip((yield* CaptureRestore).restore({ userId: user.id, dryRun: false }))
        const rows = yield* db.select().from(captures).where(eq(captures.userId, user.id))

        assert.deepStrictEqual([error, rows], [new RestoreNeedsDevice({ batches: 1 }), []])
      }))

    it.effect("a batch stored before batches named their device, a device given: that device, arrived when its id was made", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        yield* storage.put(`users/${user.id}/captures/2026-12-10/${captureIdAt(DECEMBER_10)}.json.gz`, {
          body: upload([responseRecord("HomeTimeline")]),
          contentType: "application/gzip"
        })

        yield* (yield* CaptureRestore).restore({ userId: user.id, deviceId: restorer, dryRun: false })
        const [row] = yield* db.select().from(captures).where(eq(captures.userId, user.id))

        assert.deepStrictEqual(
          [row?.id, row?.deviceId, row?.receivedAt.epochMilliseconds, row?.extension, row?.kept],
          [captureIdAt(DECEMBER_10), restorer, DECEMBER_10, "0.1.0-test", 1]
        )
      }))

    it.effect("from the user's id before a reset: copied under this user's prefix, the original kept", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user: before } = yield* ownerFixture
        const { user: after } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(before.id, uploader, upload([responseRecord("HomeTimeline")]))
        yield* drain(before.id, "capture.parse")
        const [original] = yield* db.select().from(captures)
          .where(eq(captures.id, receipt.captureId))

        const report = yield* (yield* CaptureRestore).restore({
          userId: after.id,
          fromUserId: before.id,
          dryRun: false
        })
        const [row] = yield* db.select().from(captures).where(eq(captures.userId, after.id))

        assert.deepStrictEqual(report, { objects: 1, present: 0, restored: 1, copied: 1, broken: [] })
        assert.strictEqual(row?.storageKey, original!.storageKey.replace(before.id, after.id))
        assert.deepStrictEqual(
          [yield* storage.get(row!.storageKey), Option.isSome(yield* storage.get(original!.storageKey))],
          [yield* storage.get(original!.storageKey), true]
        )
      }))

    it.effect("an object that isn't a stored batch: reported, the others restored", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, uploader, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        yield* db.delete(captures).where(eq(captures.id, receipt.captureId))
        const key = `users/${user.id}/captures/2026-12-10/${captureIdAt(DECEMBER_10)}.json.gz`
        yield* storage.put(key, { body: gzipSync("not json"), contentType: "application/gzip" })

        const report = yield* (yield* CaptureRestore).restore({ userId: user.id, dryRun: false })

        assert.deepStrictEqual(report, {
          objects: 2,
          present: 0,
          restored: 1,
          copied: 0,
          broken: [{ key, why: "Not gzipped JSON" }]
        })
      }))

    it.effect("restored, then parsed: the same posts as when it was received", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const parsing = yield* CaptureParsing
        const { user: received } = yield* ownerFixture
        const { user: restored } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(
          received.id,
          uploader,
          upload([responseRecord("HomeTimeline")])
        )
        yield* parsing.parse(received.id, receipt.captureId)
        const postsOf = (userId: UserId) =>
          db.select({ xPostId: posts.xPostId }).from(posts).where(eq(posts.userId, userId))
            .orderBy(posts.xPostId)

        yield* (yield* CaptureRestore).restore({ userId: restored.id, fromUserId: received.id, dryRun: false })
        yield* parsing.parse(restored.id, receipt.captureId)

        const [before, after] = [yield* postsOf(received.id), yield* postsOf(restored.id)]
        assert.isAbove(before.length, 0)
        assert.deepStrictEqual(after, before)
      }))
  })
})
