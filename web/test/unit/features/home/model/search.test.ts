import { assert, describe, it } from "@effect/vitest"
import * as Exit from "effect/Exit"
import * as Schema from "effect/Schema"

import { HomeSearch } from "../../../../../src/features/home/model/search.ts"

describe("HomeSearch", () => {
  it.each(
    [
      ["reads show=kept", { show: "kept" }, { show: "kept" }],
      ["reads show=media as Long form", { show: "media" }, { show: "long" }],
      ["reads show=long as Long form", { show: "long" }, { show: "long" }],
      ["drops order=expiring", { order: "expiring" }, undefined]
    ] as const
  )("%s", (_, search, decoded) => {
    const exit = Schema.decodeUnknownExit(HomeSearch)(search)

    assert.deepStrictEqual(Exit.isSuccess(exit) ? exit.value : undefined, decoded)
  })
})
