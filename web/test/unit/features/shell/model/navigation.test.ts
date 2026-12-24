import { assert, describe, it } from "@effect/vitest"

import { isAt } from "../../../../../src/features/shell/model/navigation.ts"

describe("isAt", () => {
  it.each([
    ["the screen itself", "/growth", true],
    ["one of its pages", "/growth/posts/123", true],
    ["a screen that only starts the same", "/growthy", false]
  ])("%s", (_, path, expected) => {
    assert.strictEqual(isAt(path, "/growth"), expected)
  })
})
