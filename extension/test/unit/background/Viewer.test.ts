import { assert, describe, it } from "@effect/vitest"
import { handleFor, twidOf, viewerIdOf } from "../../../src/background/Viewer.ts"

describe("viewerIdOf", () => {
  it.each([
    ["X's encoded value", "u%3D1000000000000000001", "1000000000000000001"],
    ["decoded", "u=1000000000000000001", "1000000000000000001"],
    ["quoted", "\"u=42\"", "42"],
    ["something else", "v%3D42", null],
    ["not numeric", "u%3Dabc", null],
    ["badly encoded", "u%3", null]
  ])("%s", (_name, cookie, expected) => {
    assert.strictEqual(viewerIdOf(cookie), expected)
  })

  it("no cookie (signed out): none", () => {
    assert.strictEqual(viewerIdOf(undefined), null)
  })
})

describe("twidOf", () => {
  it("the twid among the page's cookies: its value", () => {
    assert.strictEqual(twidOf("lang=en; twid=u%3D42; other=1"), "u%3D42")
  })

  it("no twid: none", () => {
    assert.isUndefined(twidOf("lang=en; xtwid=u%3D42"))
  })
})

describe("handleFor", () => {
  it("a page opened as the account signed in now: its handle", () => {
    assert.strictEqual(handleFor("sample123", "42", "42"), "sample123")
  })

  it("a page opened as another account (switched in another tab): no handle", () => {
    assert.isUndefined(handleFor("sample123", "42", "43"))
  })

  it("a page that couldn't tell which account it was opened as: no handle", () => {
    assert.isUndefined(handleFor("sample123", null, "42"))
  })

  it("signed out: no handle", () => {
    assert.isUndefined(handleFor("sample123", null, null))
  })
})
