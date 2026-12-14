import { assert, describe, it } from "@effect/vitest"
import { MemoryUpdate, MemoryWrite } from "@envoyos/tide-domain/tools/MemoryTools"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

// As an agent sends it: JSON, the goal's date a string.
const GOAL = { _tag: "goal", followers: 5000, by: "2027-03-01T00:00:00.000Z" }

describe("memory tools", () => {
  it("tide_memory_write takes a follower goal", () => {
    const params = Schema.decodeUnknownSync(Schema.toCodecJson(MemoryWrite.parametersSchema))({
      scope: "account",
      kind: "brief",
      field: "goal",
      account: "@sample123",
      text: "5,000 followers by March",
      source: "chat",
      quote: "get me to 5k by march",
      data: GOAL
    })

    assert.deepStrictEqual(params.data, {
      _tag: "goal",
      followers: 5000,
      by: DateTime.makeUnsafe("2027-03-01T00:00:00Z")
    })
  })

  it("tide_memory_update takes a follower goal", () => {
    const params = Schema.decodeUnknownSync(Schema.toCodecJson(MemoryUpdate.parametersSchema))({
      id: "memory_01jf8zq3m27ab8c4d5e6f7g8h1",
      data: GOAL
    })

    assert.deepStrictEqual(params.data, {
      _tag: "goal",
      followers: 5000,
      by: DateTime.makeUnsafe("2027-03-01T00:00:00Z")
    })
  })
})
