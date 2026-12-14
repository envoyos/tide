import { assert, it } from "@effect/vitest"
import { Effect } from "effect"

import { cursorOf, pageOf } from "../../../../src/platform/db/Keyset.ts"

it.effect("reads back the cursor of the next page", () =>
  Effect.gen(function*() {
    const rows = [{ at: 3, key: "c" }, { at: 2.5, key: "b" }, { at: 1, key: "a" }]
    const page = pageOf(rows, 2, (row) => row, (items) => items.map((row) => row.key))

    assert.deepStrictEqual(page.items, ["c", "b"])
    assert.deepStrictEqual(yield* cursorOf(page.nextPageToken!), { at: 2.5, key: "b" })
    assert.isNull(pageOf(rows, 3, (row) => row, (items) => items).nextPageToken)
  }))

it.effect.each(["1e400", "1e300", "-1e300", "\"1\""])(
  "refuses a token with the time %s",
  (at) =>
    Effect.gen(function*() {
      const error = yield* Effect.flip(cursorOf(Buffer.from(`[${at},"k"]`).toString("base64url")))

      assert.strictEqual(error._tag, "InvalidRequest")
    })
)
