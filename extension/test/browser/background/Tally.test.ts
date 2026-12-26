import { assert, describe, it } from "@effect/vitest"
import type { XUserId } from "@envoyos/tide-domain/Ids"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import * as Effect from "effect/Effect"
import { Tally } from "../../../src/background/Tally.ts"
import type { CaptureRecord } from "../../../src/capture/PageRecord.ts"
import { freshTally } from "../../utils/TestStores.ts"

const capturedAt = Date.UTC(2026, 11, 9, 10, 0, 30)
const minute = Math.floor(capturedAt / 60_000)
const search = (rawQuery: string, viewerId = "42", at = capturedAt) =>
  ({
    kind: "response",
    operation: "SearchTimeline",
    method: "GET",
    status: 200,
    variables: { rawQuery },
    body: "{}",
    capturedAt: at,
    viewerId: viewerId as XUserId
  }) as CaptureRecord

// Marks the stored minutes as an earlier version of the parser's.
const readByOlderParser = (name: string) =>
  Effect.promise(() =>
    new Promise<void>((resolve, reject) => {
      const opening = indexedDB.open(name)
      opening.onerror = () => reject(opening.error)
      opening.onsuccess = () => {
        const transaction = opening.result.transaction("minutes", "readwrite")
        const minutes = transaction.objectStore("minutes")
        const rows = minutes.getAll()
        rows.onsuccess = () => rows.result.forEach((row) => minutes.put({ ...row, parser: PARSER_VERSION - 1 }))
        transaction.onerror = () => reject(transaction.error)
        transaction.oncomplete = () => {
          opening.result.close()
          resolve()
        }
      }
    })
  )

describe("Tally", () => {
  it.effect("the same search twice in a day: two records, one search", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([search("tide")], "sample123", 0)
      yield* tally.add([search("Tide "), search("growth")], "sample123", 0)

      const [row] = yield* tally.since(capturedAt)

      assert.deepStrictEqual(
        [row?.minute, row?.viewerId, row?.counts.records, row?.counts.searches],
        [minute, "42", 3, 2]
      )
    }).pipe(Effect.provide(freshTally())))

  it.effect("the same search by two accounts: once for each", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([search("tide", "42")], null, 0)
      yield* tally.add([search("tide", "7")], null, 0)

      const rows = yield* tally.since(capturedAt)

      assert.deepStrictEqual(rows.map((row) => [row.viewerId, row.counts.searches]).sort(), [["42", 1], ["7", 1]])
    }).pipe(Effect.provide(freshTally())))

  it.effect("the same search the next day: counted again", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([search("tide")], null, 0)
      yield* tally.add([search("tide", "42", capturedAt + 86_400_000)], null, 0)

      const rows = yield* tally.since(capturedAt)

      assert.deepStrictEqual(rows.map((row) => row.counts.searches), [1, 1])
    }).pipe(Effect.provide(freshTally())))

  it.effect("a record that can't be read: counted as a failure, and the rest still counted", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      const unreadable = { kind: "seen", capturedAt, viewerId: "42" } as unknown as CaptureRecord

      yield* tally.add([unreadable, search("tide")], null, 0)
      const [row] = yield* tally.since(capturedAt)

      assert.deepStrictEqual([row?.counts.records, row?.counts.failures, row?.counts.searches], [2, 1, 1])
    }).pipe(Effect.provide(freshTally())))

  it.effect("a record an older parser couldn't read: no longer a failure, and still counted as a record", () => {
    const name = `tide-tally-test-${crypto.randomUUID()}`
    const unreadable = { kind: "seen", capturedAt, viewerId: "42" } as unknown as CaptureRecord
    return Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([unreadable, search("tide")], null, 0)
      yield* readByOlderParser(name)
      const [before] = yield* tally.since(capturedAt)
      yield* tally.add([unreadable], null, 0)
      const [after] = yield* tally.since(capturedAt)

      assert.deepStrictEqual(
        [before, after].map((row) => [row?.counts.records, row?.counts.failures, row?.counts.searches]),
        [[2, 0, 1], [3, 1, 1]]
      )
    }).pipe(Effect.provide(Tally.layerAt(name)))
  })

  it.effect("a handle the page showed: kept for its account", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([search("tide")], "sample123", 0)

      assert.deepStrictEqual([...(yield* tally.viewers)], [["42", { handle: "sample123", avatarUrl: null }]])
    }).pipe(Effect.provide(freshTally())))

  it.effect("the account's own profile in a response: its handle and avatar, kept when a later page shows none", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      const profile = {
        ...search("tide"),
        operation: "UserByScreenName",
        variables: {},
        body: JSON.stringify({
          data: {
            user: {
              result: {
                __typename: "User",
                rest_id: "42",
                core: { screen_name: "sample123", name: "Morgan" },
                avatar: { image_url: "https://pbs.twimg.com/profile_images/1/a_normal.jpg" }
              }
            }
          }
        })
      } as CaptureRecord
      yield* tally.add([profile], null, 0)
      yield* tally.add([search("tide")], "sample123", 0)

      assert.deepStrictEqual(
        [...(yield* tally.viewers)],
        [[
          "42",
          { handle: "sample123", avatarUrl: "https://pbs.twimg.com/profile_images/1/a_normal.jpg" }
        ]]
      )
    }).pipe(Effect.provide(freshTally())))

  it.effect("pruned: earlier minutes go, and a day's ids, so the search counts again", () =>
    Effect.gen(function*() {
      const tally = yield* Tally
      yield* tally.add([search("tide")], null, 0)

      yield* tally.prune(capturedAt + 60_000, "2026-12-10")
      yield* tally.add([search("tide", "42", capturedAt + 60_000)], null, 0)

      const rows = yield* tally.since(0)

      assert.deepStrictEqual(rows.map((row) => [row.minute, row.counts.searches]), [[minute + 1, 1]])
    }).pipe(Effect.provide(freshTally())))
})
