import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"

import { rememberRoute, restoreRoute } from "../../../../src/lib/session/returnRoute.ts"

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
      ["the same owner, at the root: back once", "one", "/", true],
      ["another owner: dropped", "two", "/", false],
      ["nobody signed in: dropped", undefined, "/", false],
      ["a page past the root: left where it is", "one", "/people", false]
    ] as const
  )("%s", ([, back, path, restored]) =>
    Effect.gen(function*() {
      vi.stubGlobal("location", { ...at("/library"), href: route })
      rememberRoute("one")
      vi.stubGlobal("location", at(path))

      yield* restoreRoute(back)
      yield* restoreRoute("one")

      assert.deepStrictEqual(replaceState.mock.calls, restored ? [[null, "", route]] : [])
    }))

  it.effect.each(["not json", `{"owner":"one"}`, `{"owner":"one","href":"https://elsewhere.example.org/"}`])(
    "%s stored: stays at the root",
    (value) =>
      Effect.gen(function*() {
        stored.set("tide.returnRoute", value)
        vi.stubGlobal("location", at("/"))

        yield* restoreRoute("one")

        assert.strictEqual(replaceState.mock.calls.length, 0)
      })
  )
})
