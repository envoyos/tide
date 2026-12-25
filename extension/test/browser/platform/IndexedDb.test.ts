import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { type Database, database, result } from "../../../src/platform/IndexedDb.ts"

const freshName = () => `tide-idb-test-${crypto.randomUUID()}`

const openStore = (name: string) => database(name, 1, (db) => db.createObjectStore("rows"))

const put = (db: Database, key: string, then: () => void = () => {}) =>
  db.transact(["rows"], "readwrite", async (transaction) => {
    await result(transaction.objectStore("rows").put(key, key))
    then()
  })

const keys = (db: Database) =>
  db.transact(["rows"], "readonly", (transaction) => result(transaction.objectStore("rows").getAllKeys()))

it.effect("a change that runs out of disk part way: nothing of it is kept, and the failure says so", () =>
  Effect.gen(function*() {
    const db = yield* openStore(freshName())
    yield* put(db, "before")

    const error = yield* Effect.flip(put(db, "half", () => {
      throw new DOMException("No room", "QuotaExceededError")
    }))

    assert.strictEqual(error.reason, "diskFull")
    assert.deepStrictEqual(yield* keys(db), ["before"])
  }))

it.effect("a database that failed to open: opened again by the next change, once it can be", () =>
  Effect.gen(function*() {
    const name = freshName()
    // Left by a newer build: this one can't open it.
    yield* Effect.scoped(Effect.flatMap(
      database(name, 2, (db) => db.createObjectStore("rows")),
      (newer) => put(newer, "newer")
    ))
    const db = yield* openStore(name)

    const error = yield* Effect.flip(put(db, "a"))
    yield* Effect.promise(() => result(indexedDB.deleteDatabase(name)))
    yield* put(db, "b")

    assert.strictEqual(error.reason, "unavailable")
    assert.deepStrictEqual(yield* keys(db), ["b"])
  }))

it.effect("a database another page asks this one to let go of: let go, and opened again by the next change", () =>
  Effect.gen(function*() {
    const name = freshName()
    const db = yield* openStore(name)
    yield* put(db, "old")

    yield* Effect.promise(() => result(indexedDB.deleteDatabase(name)))
    yield* put(db, "new")

    assert.deepStrictEqual(yield* keys(db), ["new"])
  }))
