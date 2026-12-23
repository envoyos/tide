import { assert, describe, layer } from "@effect/vitest"
import { InvalidRequest } from "@envoyos/tide-domain/Errors"
import { DeviceId, XPostId } from "@envoyos/tide-domain/Ids"
import { and, eq, inArray } from "drizzle-orm"
import * as Clock from "effect/Clock"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import { SqlClient } from "effect/sql"
import * as TestClock from "effect/testing/TestClock"
import { gunzipSync, gzipSync } from "node:zlib"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { views } from "../../../../src/modules/activity/tables.ts"
import { Captures, MAX_UNZIPPED_BYTES } from "../../../../src/modules/capture/Captures.ts"
import { sweepDerived } from "../../../../src/modules/capture/DerivedRetention.ts"
import { captures as capturesTable } from "../../../../src/modules/capture/tables.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { trends } from "../../../../src/modules/trends/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { Idempotency } from "../../../../src/platform/http/Idempotency.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { scheduled } from "../../../../src/roles/Control.ts"
import { reference } from "../../../../src/roles/Intents.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { captureIdAt, responseRecord, upload } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { assignment, drain } from "../../../utils/TestWork.ts"

const device = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")

layer(TestFeatures)("Captures", (it) => {
  describe("receive", () => {
    it.effect("keeps what tide reads, never a refused response, and says so", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        const records = [
          responseRecord("HomeTimeline"),
          responseRecord("contentPageQuery", { body: "{}" }),
          responseRecord("ViewerBadgeCounts", { body: "{}" }),
          responseRecord("grokAccountJwtQuery", { body: `{"token":"secret"}` })
        ]

        const receipt = yield* captures.receive(user.id, device, upload(records))
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        const stored = yield* storage.get(row!.storageKey)
        const kept = JSON.parse(gunzipSync(Option.getOrThrow(stored).body).toString("utf8"))

        assert.deepStrictEqual(
          { kept: receipt.kept, dropped: receipt.dropped, refused: receipt.refused, duplicate: receipt.duplicate },
          { kept: 2, dropped: 1, refused: 1, duplicate: false }
        )
        assert.deepStrictEqual(kept.records.map((record: { operation: string }) => record.operation), [
          "HomeTimeline",
          "contentPageQuery"
        ])
        assert.notInclude(JSON.stringify(kept), "secret")
        assert.match(
          row!.storageKey,
          new RegExp(`^users/${user.id}/captures/\\d{4}-\\d{2}-\\d{2}/${receipt.captureId}\\.json\\.gz$`)
        )
      }))

    it.effect("the stored batch carries its device and arrival time, for restoring its row from storage", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture

        const receipt = yield* (yield* Captures).receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        const stored = yield* storage.get(row!.storageKey)
        const { records: _records, ...envelope } = JSON.parse(gunzipSync(Option.getOrThrow(stored).body).toString())

        assert.deepStrictEqual(envelope, {
          batchId: envelope.batchId,
          extension: "0.1.0-test",
          deviceId: device,
          receivedAt: row!.receivedAt.epochMilliseconds
        })
      }))

    it.effect("a like's request: what it asked kept with the response", () =>
      Effect.gen(function*() {
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture

        const receipt = yield* (yield* Captures).receive(user.id, device, upload([responseRecord("FavoriteTweet")]))
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        const stored = yield* storage.get(row!.storageKey)
        const kept = JSON.parse(gunzipSync(Option.getOrThrow(stored).body).toString("utf8"))

        assert.deepStrictEqual(kept.records[0].variables, { tweet_id: "2129997000475668645" })
      }))

    it.effect("the same batch twice: stored once, the second a duplicate", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const db = yield* Database
        const { user } = yield* ownerFixture
        const batch = upload([responseRecord("HomeTimeline")], crypto.randomUUID())

        const first = yield* captures.receive(user.id, device, batch)
        const second = yield* captures.receive(user.id, device, batch)
        const rows = yield* db.select().from(capturesTable).where(eq(capturesTable.userId, user.id))

        assert.deepStrictEqual([second.captureId, second.duplicate, rows.length], [first.captureId, true, 1])
      }))

    it.effect("the same batch id from two users: each stores their own", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const batchId = crypto.randomUUID()
        const first = yield* ownerFixture
        const second = yield* ownerFixture

        const a = yield* captures.receive(first.user.id, device, upload([responseRecord("HomeTimeline")], batchId))
        const b = yield* captures.receive(second.user.id, device, upload([responseRecord("HomeTimeline")], batchId))

        assert.deepStrictEqual([a.duplicate, b.duplicate, a.captureId === b.captureId], [false, false, false])
      }))

    it.effect("not gzip: InvalidRequest, body", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture

        const error = yield* (yield* Captures).receive(user.id, device, new TextEncoder().encode("{}")).pipe(
          Effect.flip
        )

        assert.deepStrictEqual(error, new InvalidRequest({ field: "body", problem: "invalid" }))
      }))

    it.effect("unzips past the limit: InvalidRequest, body out of range", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const bomb = gzipSync(Buffer.alloc(MAX_UNZIPPED_BYTES + 1, " "))

        const error = yield* (yield* Captures).receive(user.id, device, bomb).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "body", problem: "outOfRange" }))
      }))

    it.effect("not a batch: InvalidRequest, batch", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture

        const error = yield* (yield* Captures).receive(user.id, device, upload([])).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "batch", problem: "invalid" }))
      }))
  })

  describe("resume", () => {
    it.effect("uploads in one hour arm one timer; a capture whose parse run was lost is asked for again by it", () =>
      Effect.gen(function*() {
        const sql = yield* SqlClient.SqlClient
        const db = yield* Database
        const captures = yield* Captures
        const { user } = yield* ownerFixture
        const owner = reference(user.id)
        const lost = yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        const hour = Math.floor((yield* Clock.currentTimeMillis) / 3_600_000)
        const timer = {
          job: "capture.resume",
          version: 1,
          key: `capture.resume.${hour}`,
          input: { hour },
          rule: { kind: "once", at: (hour + 2) * 3_600_000 },
          misfire: "catch_up_once",
          expiresAfterMs: 86_400_000
        }
        const registered: Array<unknown> = []
        const armed = yield* drain(user.id, "capture.arm", (capability, resource, payload) => {
          registered.push([capability, resource, payload])
          return Effect.succeed({
            ...timer,
            id: crypto.randomUUID(),
            revision: 1,
            paused: false,
            deleted: false,
            nextAt: timer.rule.at,
            lastSkippedAt: null,
            skipReason: null
          })
        })
        assert.deepStrictEqual([armed, registered], [1, [["jobs.run", timer.job, { _tag: "Register", timer }]]])

        // Core took both parses, and the first one's run ended without a parse; two hours on it is still stored. The
        // minute keeps the second ask from landing on the first one's millisecond.
        yield* sql`UPDATE job_outbox SET run_id=gen_random_uuid(), due=NULL, acknowledged=0 WHERE owner_id=${owner}`
        yield* sql`UPDATE captures SET dispatched_at=dispatched_at - interval '2 hours' WHERE id=${
          reference(lost.captureId)
        }`
        yield* TestClock.adjust("1 minute")
        const [outbox] = yield* sql<{ installation: string }>`
          SELECT installation FROM job_outbox WHERE owner_id=${owner} LIMIT 1`
        yield* assignment(owner, timer.job, timer.input, outbox!.installation)
        const parsed = yield* drain(user.id, "capture.parse")
        const [row] = yield* db.select().from(capturesTable).where(eq(capturesTable.id, lost.captureId))

        assert.deepStrictEqual([parsed, row?.status], [1, "parsed"])
      }))
  })

  describe("sweep", () => {
    it.effect("a user keeping captures 30 days: older ones deleted with their stored batches, younger ones kept", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        yield* (yield* UserSettings).update(user.id, { captureRetentionDays: 30 })
        const old = yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* TestClock.adjust("20 days")
        const young = yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        const [oldRow] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, old.captureId)
        )
        yield* TestClock.adjust("11 days")

        yield* captures.sweep(user.id)
        const left = yield* db.select({ id: capturesTable.id }).from(capturesTable).where(
          and(eq(capturesTable.userId, user.id))
        )

        assert.deepStrictEqual(left.map((row) => row.id as string), [young.captureId as string])
        assert.deepStrictEqual(yield* storage.head(oldRow!.storageKey), Option.none())
      }))

    it.effect("a user who set no retention: a capture older than any retention still kept", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const storage = yield* ObjectStorage
        const db = yield* Database
        const { user } = yield* ownerFixture
        const old = yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, old.captureId)
        )
        yield* TestClock.adjust("45 days")

        yield* captures.sweep(user.id)
        const left = yield* db.select({ id: capturesTable.id }).from(capturesTable).where(
          eq(capturesTable.userId, user.id)
        )

        assert.deepStrictEqual(left.map((each) => each.id as string), [old.captureId as string])
        assert.isTrue(Option.isSome(yield* storage.head(row!.storageKey)))
      }))
    it.effect("the retention cron runs for the installed owner only: another user's captures are left alone", () =>
      Effect.gen(function*() {
        const captures = yield* Captures
        const db = yield* Database
        const owner = (yield* ownerFixture).user
        const other = (yield* ownerFixture).user
        for (const user of [owner, other]) {
          yield* (yield* UserSettings).update(user.id, { captureRetentionDays: 30 })
          yield* captures.receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        }
        yield* TestClock.adjust("31 days")

        yield* scheduled(owner.id, {
          job: "capture.retention",
          schedule: { id: "retention", revision: 1, scheduledAt: yield* Clock.currentTimeMillis }
        }).pipe(Effect.provide(Idempotency.layer))
        const left = yield* db.select({ userId: capturesTable.userId }).from(capturesTable).where(
          inArray(capturesTable.userId, [owner.id, other.id])
        )

        assert.deepStrictEqual(left.map((row) => row.userId), [other.id])
      }))
  })

  describe("derived retention", () => {
    it.effect("trends kept 30 days and views 90: older rows of each deleted, younger ones kept", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const start = yield* DateTime.now
        const at = (days: number) => DateTime.add(start, { days })
        const seen = [0, 5, 80].map((day) => ({ day, at: at(day) }))
        yield* db.insert(trends).values(seen.map(({ at, day }) => ({
          userId: user.id,
          accountId: account.id,
          captureId: captureIdAt(day * 86_400_000),
          name: `#day${day}`,
          promoted: false,
          position: 1,
          at
        })))
        yield* db.insert(views).values(seen.map(({ at, day }) => ({
          userId: user.id,
          accountId: account.id,
          captureId: captureIdAt(day * 86_400_000),
          record: 0,
          xPostId: XPostId.make(String(100 + day)),
          dwellMs: 1000,
          at
        })))
        yield* TestClock.setTime(DateTime.add(start, { days: 91 }).epochMilliseconds)

        const deleted = yield* sweepDerived(user.id)
        const trendsLeft = yield* db.select({ name: trends.name }).from(trends).where(eq(trends.userId, user.id))
        const viewsLeft = yield* db.select({ post: views.xPostId }).from(views).where(eq(views.userId, user.id))

        assert.deepStrictEqual(
          [deleted, trendsLeft.map((row) => row.name), viewsLeft.map((row) => row.post).sort()],
          [3, ["#day80"], ["105", "180"]]
        )
      }))
  })
})
