import { assert, describe, layer } from "@effect/vitest"
import { Conflict, InvalidRequest } from "@envoyos/tide-domain/Errors"
import { DeviceId, XPostId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import { SqlClient } from "effect/sql"
import { TestClock } from "effect/testing"
import { gunzipSync } from "node:zlib"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { CaptureParsing } from "../../../../src/modules/capture/CaptureParsing.ts"
import { Captures } from "../../../../src/modules/capture/Captures.ts"
import { UNREADABLE_RECORDS } from "../../../../src/modules/capture/CaptureWrites.ts"
import {
  captureOperations,
  captures as capturesTable,
  parseFailures,
  unknownOperations
} from "../../../../src/modules/capture/tables.ts"
import { posts, sightings } from "../../../../src/modules/posts/tables.ts"
import { Users } from "../../../../src/modules/users/Users.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { reference } from "../../../../src/roles/Intents.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { responseRecord, upload, uploadOf, VIEWER, xResponse } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { ingest, rowsOf } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { StorageLimits } from "../../../utils/TestStores.ts"
import { drain } from "../../../utils/TestWork.ts"

const device = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")
const signedIn = { capturedAt: Date.UTC(2026, 11, 9, 10), viewerId: VIEWER.id }

layer(TestFeatures)("Captures, raw first", (it) => {
  it.effect("capture health keeps the last upload after the weekly count rolls over", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
      const service = yield* Captures
      const captureId = yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
      const first = (yield* service.health(user.id)).accounts.find((row) => row.accountId === account.id)
      assert.strictEqual(first?.captures, 1)
      assert.isNotNull(first?.lastCaptureAt)
      yield* TestClock.adjust("8 days")
      const later = (yield* service.health(user.id)).accounts.find((row) => row.accountId === account.id)
      assert.strictEqual(later?.captures, 0)
      assert.deepStrictEqual(later?.lastCaptureAt, first?.lastCaptureAt)
      // A newer upload moves it on; parsing the older one again doesn't move it back.
      yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
      yield* (yield* CaptureParsing).parse(user.id, captureId)
      const newest = (yield* service.health(user.id)).accounts.find((row) => row.accountId === account.id)
      assert.strictEqual(newest?.lastCaptureAt?.epochMilliseconds, yield* Clock.currentTimeMillis)
    }))

  it.effect("capture health counts the week's failing operations by account", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
      yield* ingest(user.id, [
        responseRecord("HomeTimeline", { viewer: VIEWER }),
        responseRecord("TweetDetail", { viewer: VIEWER, body: "{" })
      ])

      const health = yield* (yield* Captures).health(user.id)

      assert.deepStrictEqual(
        health.accounts.find((row) => row.accountId === account.id)?.failing.map((row) => [
          row.operation,
          row.responses,
          row.failures
        ]),
        [["TweetDetail", 1, 1]]
      )
      assert.deepStrictEqual(health.drift.map((row) => [row.operation, row.failed]), [["TweetDetail", 1]])
    }))

  describe("receive", () => {
    it.effect("rolls references back with their capture and only restores committed outstanding work", () =>
      Effect.gen(function*() {
        const sql = yield* SqlClient.SqlClient
        const { user } = yield* ownerFixture
        const owner = reference(user.id)
        const service = yield* Captures
        const payload = upload([responseRecord("TweetDetail")])
        const pending =
          sql`SELECT request->'input' AS input FROM job_outbox WHERE owner_id=${owner} AND job='capture.parse'`
        const aborted = yield* Effect.flip(
          sql.withTransaction(service.receive(user.id, device, payload).pipe(Effect.andThen(Effect.fail("abort"))))
        )
        assert.strictEqual(aborted, "abort")
        assert.deepStrictEqual(yield* pending, [])
        const receipt = yield* service.receive(user.id, device, payload)
        assert.isFalse(receipt.duplicate)
        assert.deepStrictEqual(yield* pending, [{ input: { capture: reference(receipt.captureId) } }])
        const inventory =
          sql`SELECT work->>'_tag' AS kind FROM envoyos_restore JOIN job_outbox o ON o.id::text=work->>'id' WHERE owner_id=${owner}`
        // Its parse, and the arming of the timer that resumes it, while it is stored.
        assert.deepStrictEqual(yield* inventory, [{ kind: "Intent" }, { kind: "Intent" }])
        yield* drain(user.id, "capture.parse")
        assert.deepStrictEqual(yield* inventory, [])
      }))
    it.effect("quota refusals preserve the batch for a retry and surface the same conflict for profile photos", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const limits = yield* StorageLimits
        const captures = yield* Captures
        const batch = upload([responseRecord("HomeTimeline")])
        limits.set(user.id, 0)
        const failure = yield* Effect.flip(captures.receive(user.id, device, batch))
        assert.isTrue(failure._tag === "Conflict" && failure.reason === "storageFull")
        assert.deepStrictEqual(
          yield* Effect.flip((yield* Users).setPhoto(user.id, new Uint8Array([1]))),
          new Conflict({ reason: "storageFull" })
        )
        limits.delete(user.id)
        yield* captures.receive(user.id, device, batch)
        yield* drain(user.id, "capture.parse")
      }))

    it.effect("a record tide can't read yet: kept as it came, the rest parsed, the capture partial", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const storage = yield* ObjectStorage
        const { user } = yield* ownerFixture
        const story = { kind: "story", storyId: "s1", ...signedIn }

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          upload([responseRecord("HomeTimeline"), story as never])
        )
        yield* drain(user.id, "capture.parse")
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        const stored = JSON.parse(gunzipSync(Option.getOrThrow(yield* storage.get(row!.storageKey)).body).toString())
        const failures = yield* db.select().from(parseFailures).where(
          eq(parseFailures.captureId, receipt.captureId)
        )

        assert.deepStrictEqual([receipt.kept, receipt.quarantined, row?.status, row?.quarantined], [2, 1, "partial", 1])
        assert.deepStrictEqual(stored.records[1], story)
        assert.deepStrictEqual(failures.map((failure) => [failure.operation, failure.count]), [[UNREADABLE_RECORDS, 1]])
        assert.strictEqual((yield* rowsOf(user.id)).posts, 8)
      }))

    it.effect("only records tide can't read: stored, the capture quarantined", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          uploadOf({ batchId: crypto.randomUUID(), extension: "9.9.9", records: [{ kind: "story", ...signedIn }] })
        )
        yield* drain(user.id, "capture.parse")
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )

        assert.deepStrictEqual([receipt.kept, row?.status], [1, "quarantined"])
      }))

    it.effect("a response whose operation can't be read: refused, its body never stored", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const storage = yield* ObjectStorage
        const { user } = yield* ownerFixture

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          upload([
            responseRecord("HomeTimeline"),
            { kind: "response", operation: 42, body: "a private message", ...signedIn } as never
          ])
        )
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        const stored = gunzipSync(Option.getOrThrow(yield* storage.get(row!.storageKey)).body).toString()

        assert.deepStrictEqual([receipt.kept, receipt.refused, receipt.quarantined], [1, 1, 0])
        assert.notInclude(stored, "a private message")
      }))

    it.effect("an operation tide must never keep, in a record that doesn't read: refused", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          upload([
            responseRecord("HomeTimeline"),
            { kind: "response", operation: "DMInboxTimeline", ...signedIn } as never
          ])
        )

        assert.deepStrictEqual([receipt.kept, receipt.refused, receipt.quarantined], [1, 1, 0])
      }))

    it.effect("a report of a request made on a private page: refused", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const report = {
          kind: "unknown",
          operation: "ConversationPreview",
          method: "GET",
          status: 200,
          bytes: null,
          pagePath: "/messages/1-2",
          ...signedIn
        }

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          upload([responseRecord("HomeTimeline"), report as never])
        )

        assert.deepStrictEqual([receipt.kept, receipt.refused], [1, 1])
      }))

    it.effect("more records than a batch may hold: InvalidRequest, out of range, to send smaller batches", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const nav = { kind: "nav", url: "https://x.com/home", how: "load", ...signedIn }

        const error = yield* (yield* Captures).receive(
          user.id,
          device,
          upload(Array.from({ length: 5001 }, () => nav as never))
        )
          .pipe(
            Effect.flip
          )

        assert.deepStrictEqual(error, new InvalidRequest({ field: "batch", problem: "outOfRange" }))
      }))

    it.effect("a batch without an id: InvalidRequest, batch", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture

        const error = yield* (yield* Captures).receive(
          user.id,
          device,
          uploadOf({ extension: "0.1.0", records: [responseRecord("HomeTimeline")] })
        ).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "batch", problem: "invalid" }))
      }))

    it.effect("a browser clock an hour fast: the capture flagged, its records read an hour earlier", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const now = yield* Clock.currentTimeMillis
        const record = responseRecord("HomeTimeline", { capturedAt: Date.UTC(2026, 11, 9, 11) })

        const receipt = yield* (yield* Captures).receive(
          user.id,
          device,
          uploadOf({ batchId: crypto.randomUUID(), extension: "0.2.0", sentAt: now + 3_600_000, records: [record] })
        )
        yield* drain(user.id, "capture.parse")
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )

        assert.deepStrictEqual(
          [row?.flags, row?.capturedTo?.epochMilliseconds],
          [["clockSkew"], Date.UTC(2026, 11, 9, 10)]
        )
      }))
  })

  describe("parse", () => {
    it.effect("the stored batch gone: the capture failed with why; restored, read again in full", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const storage = yield* ObjectStorage
        const parsing = yield* CaptureParsing
        const { user } = yield* ownerFixture
        const captureId = yield* ingest(user.id, [responseRecord("HomeTimeline")])
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, captureId)
        )
        const object = Option.getOrThrow(yield* storage.get(row!.storageKey))
        yield* storage.delete(row!.storageKey)

        const gone = yield* parsing.parse(user.id, captureId)
        const [failed] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, captureId)
        )
        yield* storage.put(row!.storageKey, { body: object.body, contentType: "application/gzip" })
        const again = yield* parsing.parse(user.id, captureId)

        assert.deepStrictEqual(
          [gone?.status, failed?.error, again?.status],
          ["failed", "The stored batch is gone", "parsed"]
        )
      }))

    it.effect("a stored batch that isn't gzipped JSON: failed with why, nothing else written", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const storage = yield* ObjectStorage
        const { user } = yield* ownerFixture
        const receipt = yield* (yield* Captures).receive(user.id, device, upload([responseRecord("HomeTimeline")]))
        yield* drain(user.id, "capture.parse")
        const [row] = yield* db.select().from(capturesTable).where(
          eq(capturesTable.id, receipt.captureId)
        )
        yield* storage.put(row!.storageKey, { body: new TextEncoder().encode("garbage"), contentType: "text/plain" })

        const outcome = yield* (yield* CaptureParsing).parse(user.id, receipt.captureId)

        assert.deepStrictEqual(outcome, { status: "failed", failures: 0, quarantined: 0 })
      }))

    it.effect("a body the extension left out for its size: a failure saying so, the rest read", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const huge = { ...responseRecord("TweetDetail"), body: "", bodyChars: 20_000_000 }

        const captureId = yield* ingest(user.id, [responseRecord("HomeTimeline"), huge as never])
        const operations = yield* db.select().from(captureOperations).where(
          eq(captureOperations.captureId, captureId)
        ).orderBy(captureOperations.operation)

        assert.deepStrictEqual(operations.map((row) => [row.operation, row.failures, row.firstFailure]), [
          ["HomeTimeline", 0, null],
          ["TweetDetail", 1, "the extension left out a body of 20000000 characters, too large to keep"]
        ])
      }))

    it.effect("a response X answered in a shape tide doesn't know: a failure with its shape, never its values", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const renamed = JSON.stringify({ data: { home: { feed_v3: { items: [{ text: "a secret word" }] } } } })

        const captureId = yield* ingest(user.id, [responseRecord("HomeTimeline", { body: renamed })])
        const [failure] = yield* db.select().from(parseFailures).where(
          eq(parseFailures.captureId, captureId)
        )

        assert.deepStrictEqual(failure?.samples, [{
          path: "",
          message: "nothing tide reads in it (its shape: data{home{feed_v3}})"
        }])
      }))

    it.effect("a report of a request tide doesn't read: kept with its page's kind, once however often parsed", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const report = {
          kind: "unknown",
          operation: "HomeFollowingTimeline",
          method: "GET",
          status: 200,
          bytes: 2048,
          queryId: "q1",
          variableKeys: ["count"],
          pagePath: "/home",
          ...signedIn
        }

        const captureId = yield* ingest(user.id, [report as never])
        yield* (yield* CaptureParsing).parse(user.id, captureId)
        const rows = yield* db.select().from(unknownOperations).where(
          eq(unknownOperations.userId, user.id)
        )

        assert.deepStrictEqual(rows.map((row) => [row.operation, row.pageKind, row.bytes, row.queryId]), [
          ["HomeFollowingTimeline", "home", 2048, "q1"]
        ])
      }))

    it.effect("the same response twice in one batch: its posts served once", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture

        yield* ingest(user.id, [
          responseRecord("HomeTimeline", { viewer: VIEWER }),
          responseRecord("HomeTimeline", { viewer: VIEWER })
        ])
        const served = yield* db.select().from(sightings).where(eq(sightings.userId, user.id))

        assert.strictEqual(served.length, 5)
      }))

    it.effect("a late upload older than what is stored: the newer counts stay, the history gains the older point", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const post = XPostId.make("2130205130228756645")
        const later = xResponse("HomeTimeline").replace(`"favorite_count": 33`, `"favorite_count": 34`)

        yield* ingest(user.id, [responseRecord("HomeTimeline", { body: later, capturedAt: Date.UTC(2026, 11, 9, 12) })])
        yield* ingest(user.id, [responseRecord("HomeTimeline", { capturedAt: Date.UTC(2026, 11, 9, 10) })])
        const [stored] = yield* db.select({
          post: posts.post,
          firstSeenAt: posts.firstSeenAt,
          lastSeenAt: posts.lastSeenAt
        }).from(posts).where(and(
          eq(posts.userId, user.id),
          eq(posts.xPostId, post)
        ))

        assert.deepStrictEqual(
          [stored?.post.counts.likes, stored?.lastSeenAt.epochMilliseconds, stored?.firstSeenAt.epochMilliseconds],
          [34, Date.UTC(2026, 11, 9, 12), Date.UTC(2026, 11, 9, 10)]
        )
      }))
  })
})
