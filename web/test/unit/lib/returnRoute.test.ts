import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"

import { rememberRoute, restoreRoute } from "../../../src/lib/returnRoute.ts"

const origin = "https://tide.example.org"
const route = `${origin}/library?q=private`
const at = (path: string) => ({ origin, pathname: path, search: "", hash: "", href: origin + path })

const stored = new Map<string, string>()
const replaceState = vi.fn()

beforeEach(() => {
  stored.clear()
  replaceState.mockClear()
  vi.stubGlobal("history", { replaceState })
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key)
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("restoreRoute", () => {
  it.effect.each(
    [
      ["the same owner, at the root: back once", "one", "one", "/", true],
      ["another owner: dropped", "one", "two", "/", false],
      ["nobody signed in: dropped", "one", undefined, "/", false],
      ["a page past the root: left where it is", "one", "one", "/people", false],
      ["nobody signed in when it was left: never kept", undefined, "one", "/", false]
    ] as const
  )("%s", ([, left, back, path, restored]) =>
    Effect.gen(function*() {
      yield* restoreRoute(left)
      vi.stubGlobal("location", { ...at("/library"), href: route })
      rememberRoute()
      vi.stubGlobal("location", at(path))

      yield* restoreRoute(back)
      yield* restoreRoute(back)

      assert.deepStrictEqual(replaceState.mock.calls, restored ? [[null, "", route]] : [])
    }))
})
