import { assert, it } from "@effect/vitest"
import type { PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { Queue } from "../../../src/background/Queue.ts"
import { Uploader } from "../../../src/background/Uploader.ts"
import { NO_STATE, uploaderState } from "../../../src/background/UploaderState.ts"
import { stateOf } from "../../../src/pages/Wording.ts"
import { onSettingsChanged, SettingsStore } from "../../../src/platform/Settings.ts"
import { SERVER, TOKEN, tokenOf, withBackground } from "../../utils/Background.ts"
import { stubChrome } from "../../utils/Chrome.ts"
import { opened } from "../../utils/Records.ts"

const NOW = Date.UTC(2026, 11, 9, 12)

// Queues one record, uploads it, and reads the uploader's status.
const uploadOne = Effect.gen(function*() {
  yield* (yield* Queue).add("a", [opened("https://x.com/home")])
  yield* (yield* Uploader).sync(true)
  return yield* (yield* Uploader).status
})

it.effect("a full Tide store keeps the batch and shows how to resume", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    yield* TestClock.setTime(NOW)

    const result = yield* withBackground(
      uploadOne,
      async () => Response.json({ _tag: "Conflict", reason: "storageFull" }, { status: 409 })
    )

    assert.strictEqual(result.queued.records, 1)
    assert.isAbove(result.retryAt ?? 0, NOW)
    assert.strictEqual(stateOf({ ...result, paused: false, offline: false }, NOW).label, "Storage full")
  }))

it.effect("a rate-limited upload keeps the batch, waits as long as tide asks, and says so instead of unreachable", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    yield* TestClock.setTime(NOW)

    const result = yield* withBackground(
      uploadOne,
      async () =>
        Response.json({ _tag: "RateLimited", retryAfter: 600 }, { status: 429, headers: { "retry-after": "600" } })
    )
    const words = stateOf({ ...result, paused: false, offline: false }, yield* Clock.currentTimeMillis)

    assert.deepStrictEqual([result.queued.records, result.retryAt, words.label], [1, NOW + 600_000, "Slowed down"])
    assert.notInclude(JSON.stringify(words), "reach")
  }))

it.effect("an earlier pairing's token, once its records went up: forgotten", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    const database = `tide-uploader-test-${crypto.randomUUID()}`

    yield* withBackground(
      Effect.flatMap(Uploader, (uploader) => uploader.sync(true)),
      async () => Response.error(),
      {
        database,
        state: {
          ...NO_STATE,
          connections: {
            a: { serverUrl: SERVER, token: tokenOf("tide_extension_old") },
            b: { serverUrl: SERVER, token: tokenOf(TOKEN) }
          },
          current: "b",
          rejected: ["a"]
        }
      }
    )
    const state = yield* Effect.flatMap(uploaderState(database), (store) => store.read)

    assert.deepStrictEqual([Object.keys(state.connections), state.rejected], [["b"], []])
  }))

it.effect("a receipt this build can't read: the batch counts as stored, and the queue moves on", () =>
  Effect.gen(function*() {
    yield* stubChrome()

    const result = yield* withBackground(uploadOne, async () => Response.json({ unexpected: true }))

    assert.deepStrictEqual([result.queued.records, result.setAside, result.retryAt], [0, 0, null])
  }))

it.effect("a sign-in page in front of tide answers the upload: the batch stays, and the browser stays connected", () =>
  Effect.gen(function*() {
    yield* stubChrome()

    for (const status of [200, 401]) {
      const result = yield* withBackground(
        uploadOne,
        async () =>
          new Response("<h1>Sign in</h1>", { status, headers: { "content-type": "text/html; charset=utf-8" } })
      )

      assert.deepStrictEqual([result.queued.records, result.connection], [1, "unreachable"])
    }
  }))

// Uploads in hours `from` to `to` (exclusive) of a day, once each, so no backoff holds one back.
const uploadHourly = (from: number, to: number) =>
  Effect.gen(function*() {
    for (let hour = from; hour < to; hour++) {
      yield* TestClock.setTime(Date.UTC(2026, 11, 9, hour))
      yield* (yield* Uploader).sync(false)
    }
    return yield* (yield* Uploader).status
  })

it.effect("a batch Tide keeps failing on: backed off, set aside after five tries so later ones go, sent again on Upload now", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    let broken = true

    const [failing, setAside, resent] = yield* withBackground(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        const failing = yield* uploadHourly(0, 4)
        const setAside = yield* uploadHourly(4, 5)
        broken = false
        yield* (yield* Uploader).sync(true)
        return [failing, setAside, yield* (yield* Uploader).status] as const
      }),
      async (input) => {
        if (new Request(input).url.endsWith("/ingest") && broken) return new Response("oops", { status: 500 })
        return Response.json({
          captureId: "capture_01m9d3xr80f8dr5gymwqvafe69",
          kept: 1,
          dropped: 0,
          refused: 0,
          duplicate: false,
          quarantined: 0
        })
      }
    )

    assert.deepStrictEqual(
      [failing.queued.records, failing.setAside, failing.connection, failing.retryAt !== null],
      [1, 0, "failing", true]
    )
    assert.deepStrictEqual([setAside.queued.records, setAside.setAside], [0, 1])
    assert.deepStrictEqual(
      [resent.queued.records, resent.setAside, resent.lastUpload],
      [0, 0, {
        at: Date.UTC(2026, 11, 9, 4),
        kept: 1
      }]
    )
  }))

it.effect("Tide unreachable for longer than it takes to set a batch aside: the batch stays queued", () =>
  Effect.gen(function*() {
    yield* stubChrome()

    const result = yield* withBackground(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        return yield* uploadHourly(0, 8)
      }),
      async () => {
        throw new TypeError("Failed to fetch")
      }
    )

    assert.deepStrictEqual([result.queued.records, result.setAside, result.connection], [1, 0, "unreachable"])
  }))

const DEVICE = {
  id: "device_01m9d3xr80f8dr5gymwqvafe69",
  userId: "user_01m9d3xr80f8dr5gymwqvafe69",
  name: "Test browser",
  scopes: ["ingest", "read", "ask"],
  createdAt: "2026-12-09T12:00:00.000Z",
  lastUsedAt: null,
  revokedAt: null
}

it.effect("the token is asked about once when pairing, and not again for a setting the connection doesn't depend on", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    const asked: Array<string> = []
    const changed: Array<Parameters<Parameters<typeof onSettingsChanged>[0]>[0]> = []

    const paired = yield* withBackground(
      Effect.gen(function*() {
        const uploader = yield* Uploader
        const settings = yield* SettingsStore
        yield* Effect.acquireRelease(
          Effect.sync(() => onSettingsChanged((settings) => changed.push(settings))),
          (stop) => Effect.sync(stop)
        )
        const paired = yield* uploader.pair(SERVER, "ABCD2345" as PairingCode)
        yield* settings.update({ overlay: { dots: false } })
        yield* Effect.forEach(changed, uploader.follow)
        return paired
      }),
      async (input) => {
        const { url } = new Request(input)
        asked.push(new URL(url).pathname)
        return url.endsWith("/pair")
          ? Response.json({ device: DEVICE, token: TOKEN })
          : new Response("down", { status: 503 })
      },
      { state: NO_STATE }
    )

    assert.strictEqual(paired.outcome, "paired")
    assert.strictEqual(changed.length, 2)
    assert.strictEqual(asked.filter((path) => path.endsWith("/me")).length, 1)
  }))
