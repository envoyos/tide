import { assert, describe, layer } from "@effect/vitest"
import { Conflict } from "@envoyos/tide-domain/Errors"
import { DeviceId, type UserId } from "@envoyos/tide-domain/Ids"
import { and, count, eq } from "drizzle-orm"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import { TestClock } from "effect/testing"
import { CaptureParsing } from "../../../../src/modules/capture/CaptureParsing.ts"
import { Captures } from "../../../../src/modules/capture/Captures.ts"
import { Rebuilds } from "../../../../src/modules/capture/Rebuilds.ts"
import { captures as capturesTable } from "../../../../src/modules/capture/tables.ts"
import { posts } from "../../../../src/modules/posts/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { captureIdAt, responseRecord, upload } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { drain } from "../../../utils/TestWork.ts"

const device = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")
const ALL = { from: null, to: null, belowVersion: null, statuses: [] }
const DECEMBER_10 = Date.UTC(2026, 11, 10, 9)

layer(TestFeatures)("Rebuilds", (it) => {
  // A capture whose stored batch couldn't be read when it arrived (left failed), its batch put back since: what a
  // rebuild is for. Returns its id.
  const failedThenRestored = Effect.gen(function*() {
    const db = yield* Database
    const storage = yield* ObjectStorage
    const { user } = yield* ownerFixture
    const receipt = yield* (yield* Captures).receive(user.id, device, upload([responseRecord("HomeTimeline")]))
    yield* drain(user.id, "capture.parse")
    const [row] = yield* db.select().from(capturesTable).where(
      eq(capturesTable.id, receipt.captureId)
    )
    const batch = Option.getOrThrow(yield* storage.get(row!.storageKey))
    yield* storage.delete(row!.storageKey)
    yield* db.delete(posts).where(eq(posts.userId, user.id))
    yield* (yield* CaptureParsing).parse(user.id, receipt.captureId)
    yield* storage.put(row!.storageKey, { body: batch.body, contentType: "application/gzip" })
    return { user, captureId: receipt.captureId }
  })

  const postsOf = Effect.fnUntraced(function*(userId: UserId) {
    const [row] = yield* (yield* Database).select({ n: count() }).from(posts)
      .where(eq(posts.userId, userId))
    return row?.n ?? 0
  })

  describe("create", () => {
    it.effect("resumes from the next committed cursor after a full batch", () => Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const captures = yield* Captures
      const service = yield* Rebuilds
      for (let n = 0; n < 26; n++) {
        yield* captures.receive(user.id, device, upload([responseRecord("TweetDetail", { body: "{}" })]))
      }
      const rebuild = yield* service.create(user.id, ALL, { dryRun: false })
      yield* TestClock.withLive(drain(user.id, "capture.rebuild", undefined, 1))
      assert.strictEqual((yield* service.get(user.id, rebuild.id))?.done, 25)
      yield* service.runSlice(user.id, rebuild.id, 0, 25, Duration.zero)
      assert.strictEqual(yield* TestClock.withLive(drain(user.id, "capture.rebuild")), 1)
      const last = yield* service.get(user.id, rebuild.id)
      assert.deepStrictEqual([last?.status, last?.done], ["done", 26])
    }))
    it.effect("captures last read by a parser below 2, or in a status: only those, oldest first", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const captures = yield* Captures
        const { user } = yield* ownerFixture
        const old = yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* captures.receive(user.id, device, upload([responseRecord("TweetDetail")]))
        yield* drain(user.id, "capture.parse")
        // What a capture read before parser versions were kept holds, as the migration left it.
        yield* db.update(capturesTable).set({ parserVersion: 1 }).where(and(
          eq(capturesTable.userId, user.id),
          eq(capturesTable.id, old.captureId)
        ))

        const below = yield* (yield* Rebuilds).create(user.id, { ...ALL, belowVersion: 2 }, { dryRun: false })
        yield* drain(user.id, "capture.rebuild")
        const partial = yield* (yield* Rebuilds).create(user.id, { ...ALL, statuses: ["partial"] }, { dryRun: false })

        assert.deepStrictEqual([below.total, below.status, partial.total], [1, "running", 0])
      }))

    it.effect("a second start while one runs, a rebuild or a restore: Conflict with the running one's id", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const rebuilds = yield* Rebuilds
        yield* (yield* Captures).receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        const running = yield* rebuilds.create(user.id, ALL, { dryRun: true })

        const again = yield* Effect.flip(rebuilds.create(user.id, ALL, { dryRun: false }))
        const restore = yield* Effect.flip(rebuilds.restore(user.id, null))
        yield* drain(user.id, "capture.rebuild")
        const after = yield* rebuilds.create(user.id, ALL, { dryRun: false })

        const busy = new Conflict({ reason: "rebuildRunning", existingId: running.id })
        assert.deepStrictEqual([again, restore, after.status], [busy, busy, "running"])
      }))

    it.effect("a run that stopped making progress an hour ago: marked failed by the next start", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const rebuilds = yield* Rebuilds
        const stalled = yield* rebuilds.create(user.id, ALL, { dryRun: false })

        yield* TestClock.adjust("61 minutes")
        const next = yield* rebuilds.create(user.id, ALL, { dryRun: false })
        const before = yield* rebuilds.get(user.id, stalled.id)

        assert.deepStrictEqual(
          [before?.status, before?.error, next.status],
          ["failed", "Stopped making progress.", "running"]
        )
      }))

    it.effect("a capture that arrives once the rebuild started: not read by it", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const captures = yield* Captures
        const rebuilds = yield* Rebuilds
        yield* captures.receive(user.id, device, upload([responseRecord("TweetDetail", { body: "{}" })]))
        const rebuild = yield* rebuilds.create(user.id, ALL, { dryRun: false })
        yield* TestClock.adjust("1 second")
        yield* captures.receive(user.id, device, upload([responseRecord("TweetDetail", { body: "{}" })]))

        yield* drain(user.id, "capture.rebuild")
        const done = yield* rebuilds.get(user.id, rebuild.id)

        assert.deepStrictEqual([done?.status, done?.total, done?.done], ["done", 1, 1])
      }))

    it.effect("another user's captures: never selected", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const { user: other } = yield* ownerFixture
        yield* (yield* Captures).receive(other.id, device, upload([responseRecord("HomeTimeline")]))

        const rebuild = yield* (yield* Rebuilds).create(user.id, ALL, { dryRun: false })

        assert.strictEqual(rebuild.total, 0)
      }))
  })

  describe("RebuildCaptures", () => {
    it.effect("a dry run: what reading again would add, and nothing written", () =>
      Effect.gen(function*() {
        const { captureId, user } = yield* failedThenRestored
        const rebuilds = yield* Rebuilds
        const rebuild = yield* rebuilds.create(user.id, { ...ALL, statuses: ["failed"] }, { dryRun: true })

        yield* drain(user.id, "capture.rebuild")
        const done = yield* rebuilds.get(user.id, rebuild.id)
        const [capture] = yield* (yield* Database).select({ status: capturesTable.status }).from(capturesTable)
          .where(eq(capturesTable.id, captureId))

        assert.deepStrictEqual(
          [done?.status, done?.done, done?.report?.sampled, done?.report?.tables["posts"], capture?.status],
          ["done", 1, 1, { added: 8, changed: 0 }, "failed"]
        )
        assert.strictEqual(yield* postsOf(user.id), 0)
      }))

    it.effect("a rebuild of the failed captures: each read again, the capture parsed, the rebuild done", () =>
      Effect.gen(function*() {
        const { captureId, user } = yield* failedThenRestored
        const rebuilds = yield* Rebuilds
        const rebuild = yield* rebuilds.create(user.id, { ...ALL, statuses: ["failed"] }, { dryRun: false })

        yield* drain(user.id, "capture.rebuild")
        const done = yield* rebuilds.get(user.id, rebuild.id)
        const [capture] = yield* (yield* Database).select({ status: capturesTable.status }).from(capturesTable)
          .where(eq(capturesTable.id, captureId))

        assert.deepStrictEqual([done?.status, done?.done, done?.failed, capture?.status], ["done", 1, 0, "parsed"])
        assert.strictEqual(yield* postsOf(user.id), 8)
      }))

    it.effect("a slice read again after a restart: counted once", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const rebuilds = yield* Rebuilds
        const { user } = yield* ownerFixture
        yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        const rebuild = yield* rebuilds.create(user.id, ALL, { dryRun: false })

        yield* rebuilds.runSlice(user.id, rebuild.id, 0, 25, Duration.zero)
        yield* rebuilds.runSlice(user.id, rebuild.id, 0, 25, Duration.zero)
        const after = yield* rebuilds.get(user.id, rebuild.id)

        assert.deepStrictEqual([after?.done, after?.failed], [1, 0])
      }))
  })

  describe("restore", () => {
    it.effect("a reset: the restore job makes the rows again, asks for their parse, and keeps its report", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        yield* db.delete(capturesTable).where(eq(capturesTable.id, receipt.captureId))
        yield* TestClock.adjust("1 minute")
        const rebuilds = yield* Rebuilds

        const started = yield* rebuilds.restore(user.id, null)
        yield* drain(user.id, "capture.restore")
        const done = yield* rebuilds.get(user.id, started.id)

        assert.deepStrictEqual(
          [started.kind, started.status, done?.status, done?.restore, done?.total, done?.done],
          ["restore", "running", "done", { objects: 1, present: 0, restored: 1, copied: 0, broken: 0 }, 1, 1]
        )
        assert.strictEqual(yield* drain(user.id, "capture.parse"), 1)
      }))

    it.effect("batches that don't name their device and no device given: the restore fails saying so", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        yield* (yield* ObjectStorage).put(`users/${user.id}/captures/2026-12-10/${captureIdAt(DECEMBER_10)}.json.gz`, {
          body: upload([responseRecord("HomeTimeline")]),
          contentType: "application/gzip"
        })
        const rebuilds = yield* Rebuilds

        const started = yield* rebuilds.restore(user.id, null)
        yield* drain(user.id, "capture.restore")
        const done = yield* rebuilds.get(user.id, started.id)

        assert.deepStrictEqual(
          [done?.status, done?.error],
          ["failed", "1 stored batch doesn't name the device that sent it. Choose a device and restore again."]
        )
      }))
  })
})
