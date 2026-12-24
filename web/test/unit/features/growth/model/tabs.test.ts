import { assert, describe, it } from "@effect/vitest"

import { tabOf } from "../../../../../src/features/growth/model/tabs.ts"

describe("tabOf", () => {
  it.each([
    ["Overview at /growth", "/growth", "/growth"],
    ["Overview ignores a trailing slash", "/growth/", "/growth"],
    ["a tab at its own path", "/growth/what-works", "/growth/what-works"],
    ["a post page belongs to Posts", "/growth/posts/1234", "/growth/posts"],
    ["a path outside Growth belongs to no tab", "/home", undefined]
  ])("%s", (_, path, tab) => {
    assert.strictEqual(tabOf(path), tab)
  })
})
