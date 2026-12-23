import { assert, describe, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { FetchHttpClient } from "effect/http"
import * as Layer from "effect/Layer"
import { Queue } from "../../../src/background/Queue.ts"
import { Tide } from "../../../src/background/Tide.ts"
import { Uploader } from "../../../src/background/Uploader.ts"
import { openUploaderState } from "../../../src/background/UploaderState.ts"
import { stateOf } from "../../../src/shared/Wording.ts"
import { opened } from "../../utils/Records.ts"
import { freshQueue } from "../../utils/TestQueue.ts"

const LIMITS = { records: 100, bytes: 1_000_000 }

describe("Queue", () => {
  it.effect("records queued: one batch with all of them, under their connection", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1"), opened("https://x.com/2")])

      const batch = yield* queue.next(LIMITS)

      assert.deepStrictEqual(
        [batch?.connection, batch?.records.map((record) => record.kind === "nav" && record.url)],
        ["a", ["https://x.com/1", "https://x.com/2"]]
      )
    }).pipe(Effect.provide(freshQueue())))

  it.effect("records an older build queued on a private page: never in a batch, and they leave the queue", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/messages/111-222"), opened("https://x.com/1")])
      yield* queue.add("a", [opened("https://x.com/settings/account")])

      const batch = yield* queue.next(LIMITS)
      yield* queue.complete(batch!.batchId)

      assert.deepStrictEqual(
        [batch?.records.map((record) => record.kind === "nav" && record.url), yield* queue.next(LIMITS)],
        [["https://x.com/1"], undefined]
      )
      assert.strictEqual((yield* queue.totals).records, 0)
    }).pipe(Effect.provide(freshQueue())))

  it.effect("a batch formed and not yet uploaded: the same batch, with its id, again", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1")])
      const first = yield* queue.next(LIMITS)
      yield* queue.add("a", [opened("https://x.com/2")])

      const again = yield* queue.next(LIMITS)

      assert.deepStrictEqual(again, first)
    }).pipe(Effect.provide(freshQueue())))

  it.effect("a batch uploaded: its records leave the queue", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1")])
      const batch = yield* queue.next(LIMITS)

      yield* queue.complete(batch!.batchId)

      assert.deepStrictEqual([yield* queue.next(LIMITS), (yield* queue.totals).records], [undefined, 0])
    }).pipe(Effect.provide(freshQueue())))

  it.effect("a batch released: its records form a new batch, with a new id", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1"), opened("https://x.com/2")])
      const first = yield* queue.next(LIMITS)

      yield* queue.release(first!.batchId)
      const smaller = yield* queue.next({ ...LIMITS, records: 1 })

      assert.notStrictEqual(smaller?.batchId, first?.batchId)
      assert.strictEqual(smaller?.records.length, 1)
    }).pipe(Effect.provide(freshQueue())))

  it.effect("records under two connections: a batch holds only the oldest connection's", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("old", [opened("https://x.com/1")])
      yield* queue.add("new", [opened("https://x.com/2")])
      yield* queue.add("old", [opened("https://x.com/3")])

      const batch = yield* queue.next(LIMITS)

      assert.deepStrictEqual(
        [batch?.connection, batch?.records.map((record) => record.kind === "nav" && record.url)],
        ["old", ["https://x.com/1", "https://x.com/3"]]
      )
    }).pipe(Effect.provide(freshQueue())))

  it.effect("more records than a batch takes: up to its limit", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1"), opened("https://x.com/2"), opened("https://x.com/3")])

      const batch = yield* queue.next({ ...LIMITS, records: 2 })

      assert.strictEqual(batch?.records.length, 2)
    }).pipe(Effect.provide(freshQueue())))

  it.effect("a queue over its limit: the oldest records go, counted", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      const record = opened("https://x.com/1")
      const size = JSON.stringify(record).length
      yield* queue.add("a", [record, opened("https://x.com/2"), opened("https://x.com/3")])

      const dropped = yield* queue.trim(size * 2)
      const batch = yield* queue.next(LIMITS)

      assert.strictEqual(dropped, 1)
      assert.deepStrictEqual(
        { records: (yield* queue.totals).records, droppedOldest: (yield* queue.totals).droppedOldest },
        { records: 2, droppedOldest: 1 }
      )
      assert.deepStrictEqual(batch?.records.map((queued) => queued.kind === "nav" && queued.url), [
        "https://x.com/2",
        "https://x.com/3"
      ])
    }).pipe(Effect.provide(freshQueue())))

  it.effect("a queue over its limit with a batch formed: the batch's records stay", () =>
    Effect.gen(function*() {
      const queue = yield* Queue
      yield* queue.add("a", [opened("https://x.com/1")])
      const batch = yield* queue.next(LIMITS)

      const dropped = yield* queue.trim(0)

      assert.strictEqual(dropped, 0)
      assert.deepStrictEqual(yield* queue.next(LIMITS), batch)
    }).pipe(Effect.provide(freshQueue())))
})

// What `chrome.storage.local` holds, as the background and the scripts in X's pages read it.
const stubChrome = (stored: Record<string, unknown>) =>
  vi.stubGlobal("chrome", {
    runtime: { id: "a".repeat(32), getManifest: () => ({ version: "1.0.0" }) },
    storage: {
      local: {
        get: async (keys: string | ReadonlyArray<string>) =>
          Object.fromEntries([keys].flat().flatMap((key) => key in stored ? [[key, stored[key]]] : [])),
        set: async (next: Record<string, unknown>) => void Object.assign(stored, next),
        remove: async (keys: string | ReadonlyArray<string>) => {
          for (const key of [keys].flat()) delete stored[key]
        }
      }
    }
  })

// Runs `effect` with an uploader of its own, whose calls to tide `fetch` answers.
const withUploader = <A>(
  effect: Effect.Effect<A, never, Queue | Uploader>,
  fetch: typeof globalThis.fetch,
  database = `tide-uploader-test-${crypto.randomUUID()}`
) => {
  const services = Layer.merge(freshQueue(), Tide.layer.pipe(Layer.provide(FetchHttpClient.layer)))
  return Effect.runPromise(effect.pipe(
    Effect.provide(Uploader.layerAt(database).pipe(Layer.provideMerge(services))),
    Effect.provideService(FetchHttpClient.Fetch, fetch)
  ))
}

const TOKEN = "tide_extension_test"
const SERVER = "https://tide.example.test"

it("a full Tide store keeps the batch and shows how to resume", async () => {
  stubChrome({ uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a" } })
  try {
    const result = await withUploader(
      Effect.gen(function*() {
        const queue = yield* Queue
        const uploader = yield* Uploader
        yield* queue.add("a", [opened("https://x.com/home")])
        yield* uploader.sync(true)
        return yield* uploader.status
      }),
      async () => Response.json({ _tag: "Conflict", reason: "storageFull" }, { status: 409 })
    )
    assert.strictEqual(result.queued.records, 1)
    assert.isNotNull(result.retryAt)
    assert.strictEqual(stateOf({ ...result, paused: false, offline: false }, Date.now()).label, "Storage full")
  } finally {
    vi.unstubAllGlobals()
  }
})

it("a rate-limited upload keeps the batch, waits as long as tide asks, and says so instead of unreachable", async () => {
  stubChrome({ uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a" } })
  try {
    const before = Date.now()
    const result = await withUploader(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        yield* (yield* Uploader).sync(true)
        return yield* (yield* Uploader).status
      }),
      async () =>
        Response.json({ _tag: "RateLimited", retryAfter: 600 }, { status: 429, headers: { "retry-after": "600" } })
    )
    assert.strictEqual(result.queued.records, 1)
    assert.isAtLeast(result.retryAt ?? 0, before + 600_000)
    const words = stateOf({ ...result, paused: false, offline: false }, Date.now())
    assert.strictEqual(words.label, "Too many uploads")
    assert.notInclude(JSON.stringify(words), "reach")
  } finally {
    vi.unstubAllGlobals()
  }
})

it("a device token an older build kept where X's pages can read it: moved out, and uploads go on with it", async () => {
  const stored: Record<string, unknown> = {
    settings: { serverUrl: SERVER, token: TOKEN, paused: false },
    uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a", connection: "connected" }
  }
  stubChrome(stored)
  const sent: Array<string | null> = []
  try {
    await withUploader(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        yield* (yield* Uploader).sync(true)
      }),
      async (input, init) => {
        sent.push(new Request(input, init).headers.get("authorization"))
        return Response.json({ _tag: "Conflict", reason: "storageFull" }, { status: 409 })
      }
    )
    assert.notInclude(JSON.stringify(stored), TOKEN)
    assert.deepStrictEqual(
      [stored["settings"], sent],
      [{ serverUrl: SERVER, paused: false, paired: true }, [
        `Bearer ${TOKEN}`
      ]]
    )
  } finally {
    vi.unstubAllGlobals()
  }
})

it("an earlier pairing's token, once its records went up: forgotten", async () => {
  stubChrome({
    uploader: {
      connections: { a: { serverUrl: SERVER, token: "tide_extension_old" }, b: { serverUrl: SERVER, token: TOKEN } },
      current: "b",
      rejected: ["a"]
    }
  })
  const database = `tide-uploader-test-${crypto.randomUUID()}`
  try {
    await withUploader(
      Effect.flatMap(Uploader, (uploader) => uploader.sync(true)),
      async () => Response.error(),
      database
    )
    const store = await openUploaderState(database)
    const state = await store.read()
    store.close()
    assert.deepStrictEqual([Object.keys(state.connections), state.rejected], [["b"], []])
  } finally {
    vi.unstubAllGlobals()
  }
})

it("a receipt this build can't read: the batch counts as stored, and the queue moves on", async () => {
  stubChrome({ uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a" } })
  try {
    const result = await withUploader(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        yield* (yield* Uploader).sync(true)
        return yield* (yield* Uploader).status
      }),
      async () => Response.json({ unexpected: true })
    )
    assert.deepStrictEqual([result.queued.records, result.setAside, result.retryAt], [0, 0, null])
  } finally {
    vi.unstubAllGlobals()
  }
})

// Uploads in hours `from` to `to` (exclusive) of a day, once each, so no backoff holds one back.
const uploadHourly = (from: number, to: number) =>
  Effect.gen(function*() {
    for (let hour = from; hour < to; hour++) {
      vi.setSystemTime(Date.UTC(2026, 11, 9, hour))
      yield* (yield* Uploader).sync(false)
    }
    return yield* (yield* Uploader).status
  })

it("a batch Tide keeps failing on: backed off, set aside after five tries so later ones go, sent again on Upload now", async () => {
  stubChrome({ uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a" } })
  vi.useFakeTimers({ toFake: ["Date"] })
  let broken = true
  try {
    const [failing, setAside, resent] = await withUploader(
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
    assert.deepStrictEqual([resent.queued.records, resent.setAside, resent.lastUpload !== null], [0, 0, true])
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})

it("Tide unreachable for longer than it takes to set a batch aside: the batch stays queued", async () => {
  stubChrome({ uploader: { connections: { a: { serverUrl: SERVER, token: TOKEN } }, current: "a" } })
  vi.useFakeTimers({ toFake: ["Date"] })
  try {
    const result = await withUploader(
      Effect.gen(function*() {
        yield* (yield* Queue).add("a", [opened("https://x.com/home")])
        return yield* uploadHourly(0, 8)
      }),
      async () => {
        throw new TypeError("Failed to fetch")
      }
    )
    assert.deepStrictEqual([result.queued.records, result.setAside, result.connection], [1, 0, "unreachable"])
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
