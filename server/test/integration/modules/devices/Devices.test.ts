import { assert, layer } from "@effect/vitest"
import { eq, sql } from "drizzle-orm"
import { Effect, Option, Redacted } from "effect"
import { TestClock } from "effect/testing"
import { DEVICE_LIMIT, Devices } from "../../../../src/modules/devices/Devices.ts"
import { devicePairings } from "../../../../src/modules/devices/tables.ts"
import { users as usersTable } from "../../../../src/modules/users/tables.ts"
import { Users } from "../../../../src/modules/users/Users.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { ownerFixture, testClient } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

layer(TestFeatures)("Owner credentials", (it) => {
  it.effect("a pairing code can be redeemed exactly once and revoking its device invalidates the token", () =>
    Effect.gen(function*() {
      const devices = yield* Devices
      const { user } = yield* ownerFixture
      const { code } = yield* devices.pairing(user.id, { name: "Extension", scopes: ["ingest"] })
      const claim = Effect.result(devices.pair(code, testClient))
      const results = yield* Effect.all([claim, claim], { concurrency: 2 })
      assert.deepStrictEqual(results.map((result) => result._tag).sort(), ["Failure", "Success"])

      for (const result of results) {
        if (result._tag === "Failure") {
          assert.strictEqual(result.failure._tag, "NotFound")
          continue
        }

        const { token, device } = result.success
        assert.match(token, /^tide_extension_/)
        assert.strictEqual(Option.getOrThrow(yield* devices.live(Redacted.make(token))).userId, user.id)
        yield* devices.revoke(user.id, device.id, testClient)
        assert.isTrue(Option.isNone(yield* devices.live(Redacted.make(token))))
      }
    }))

  it.effect("a pairing refused at capacity can be retried once a device is revoked", () =>
    Effect.gen(function*() {
      const devices = yield* Devices
      const { user } = yield* ownerFixture
      const made = yield* Effect.forEach(
        Array.from({ length: DEVICE_LIMIT }),
        (_, i) => devices.create(user.id, { name: "Device " + i, scopes: ["read"] }, testClient)
      )
      const { code } = yield* devices.pairing(user.id, { name: "Extension", scopes: ["ingest"] })
      assert.strictEqual((yield* Effect.flip(devices.pair(code, testClient)))._tag, "Conflict")
      yield* devices.revoke(user.id, made[0]!.device.id, testClient)
      assert.strictEqual((yield* devices.pair(code, testClient)).device.name, "Extension")
    }))

  it.effect("expired tokens stop granting access", () =>
    Effect.gen(function*() {
      const devices = yield* Devices
      const { user } = yield* ownerFixture
      const { token } = yield* devices.create(user.id, { name: "Reader", scopes: ["read"] }, testClient)
      assert.isTrue(Option.isSome(yield* devices.live(Redacted.make(token))))

      yield* TestClock.adjust("31 days")
      assert.isTrue(Option.isNone(yield* devices.live(Redacted.make(token))))
    }))

  it.effect("a token in use renews itself, and the list drops a device a month after it stopped", () =>
    Effect.gen(function*() {
      const devices = yield* Devices
      const { user } = yield* ownerFixture
      const { token, device } = yield* devices.create(user.id, { name: "Reader", scopes: ["read"] }, testClient)
      const listed = Effect.map(devices.list(user.id), (all) => all.map((each) => each.name))

      // Sixty days of use, each call within thirty days of the one before.
      for (const _ of [1, 2, 3]) {
        yield* TestClock.adjust("20 days")
        assert.isTrue(Option.isSome(yield* devices.live(Redacted.make(token))))
      }
      yield* devices.revoke(user.id, device.id, testClient)
      yield* TestClock.adjust("29 days")
      const recent = yield* listed
      yield* TestClock.adjust("2 days")

      assert.deepStrictEqual([recent, yield* listed], [["Reader"], []])
    }))

  it.effect("a new pairing code clears the user's run-out ones", () =>
    Effect.gen(function*() {
      const devices = yield* Devices
      const db = yield* Database
      const { user } = yield* ownerFixture
      yield* devices.pairing(user.id, { name: "Old", scopes: ["ingest"] })
      yield* TestClock.adjust("11 minutes")
      yield* devices.pairing(user.id, { name: "New", scopes: ["ingest"] })

      const rows = yield* db.select({ name: devicePairings.name }).from(devicePairings)
        .where(eq(devicePairings.userId, user.id))
      assert.deepStrictEqual(rows, [{ name: "New" }])
    }))

  it.effect("concurrent preference writes preserve other settings and remain isolated by owner", () =>
    Effect.gen(function*() {
      const users = yield* Users
      const { user } = yield* ownerFixture
      const other = yield* ownerFixture
      yield* Effect.all([
        users.setPreference(user.id, { key: "theme", value: "dark" }),
        users.setPreference(user.id, { key: "table.growth.posts.hidden", value: ["reach"] }),
        users.setPreference(user.id, { key: "clock", value: "h12" })
      ], { concurrency: 3 })
      const saved = { theme: "dark", "table.growth.posts.hidden": ["reach"], clock: "h12" } as const

      assert.deepStrictEqual(yield* users.preferences(user.id), saved)
      assert.deepStrictEqual(yield* users.preferences(other.user.id), {})

      // A value an older client stored that no longer fits its key is left out; the rest still reads.
      yield* (yield* Database).update(usersTable).set({
        preferences: sql`${usersTable.preferences} || '{"accent":"teal","suggestions.order":"newest"}'::jsonb`
      }).where(eq(usersTable.id, user.id))
      assert.deepStrictEqual(yield* users.preferences(user.id), { ...saved, "suggestions.order": "newest" })
    }))
})
