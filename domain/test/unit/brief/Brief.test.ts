import { assert, describe, it } from "@effect/vitest"
import { Day } from "@envoyos/tide-domain/brief/Brief"
import * as Schema from "effect/Schema"

describe("Day", () => {
  it.each(["2026-12-14", "2028-02-29", "1970-01-01"])("takes %s", (day) => {
    assert.isTrue(Schema.is(Day)(day))
  })

  it.each(["2026-02-29", "2026-02-30", "2026-04-31", "2026-13-01", "2026-00-10", "2026-01-00", "0000-01-01", "26-1-1"])(
    "refuses %s",
    (day) => {
      assert.isFalse(Schema.is(Day)(day))
    }
  )
})
