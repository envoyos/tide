import { assert, describe, it } from "@effect/vitest"

import { clientAddress } from "../../../../src/platform/http/Caller.ts"

describe("clientAddress", () => {
  it.each(
    [
      ["no header", undefined, 1, "10.0.0.1"],
      ["no trusted proxy", "203.0.113.9", 0, "10.0.0.1"],
      ["one proxy", "198.51.100.7, 203.0.113.9", 1, "203.0.113.9"],
      ["two proxies", "198.51.100.7, 203.0.113.9, 192.0.2.4", 2, "203.0.113.9"],
      ["fewer entries than proxies", "203.0.113.9", 3, "203.0.113.9"],
      ["an empty header", " , ", 1, "10.0.0.1"]
    ] as const
  )("%s", (_, forwardedFor, hops, expected) => {
    assert.strictEqual(clientAddress(forwardedFor, "10.0.0.1", hops), expected)
  })
})
