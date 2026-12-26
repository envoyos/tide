import { assert, describe, it } from "@effect/vitest"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

import { loadedOf, type Page, pagedList } from "../../../src/lib/paging.ts"

describe("pagedList", () => {
  const asked: Array<unknown> = []
  const list = pagedList((query: { readonly account: string; readonly kinds?: ReadonlyArray<string> }, token) => {
    asked.push({ ...query, ...token })
    return Atom.make(AsyncResult.initial<Page<number>>())
  })

  it("queries with the same values: one atom, whatever order they are written in", () => {
    const page = list.page({ account: "a", kinds: ["search"] })

    assert.strictEqual(list.page({ kinds: ["search"], account: "a" }), page)
    assert.notStrictEqual(list.page({ account: "a", kinds: ["video"] }), page)
  })

  it("pages read together: the first asks without a token, the next with its own", () => {
    asked.length = 0
    AtomRegistry.make().get(list.pages({ account: "b" }, ["", "2"]))

    assert.deepStrictEqual(asked, [{ account: "b" }, { account: "b", pageToken: "2" }])
  })
})

describe("loadedOf", () => {
  const first = AsyncResult.success({ items: [1, 2], nextPageToken: "2" })
  const last = AsyncResult.success({ items: [3], nextPageToken: null })

  it("the first page loading: nothing yet", () => {
    assert.deepStrictEqual(loadedOf<number>([AsyncResult.initial()], [""]), {
      items: undefined,
      failed: false,
      more: "loading",
      next: null,
      failedToken: null
    })
  })

  it("the first page failed: failed, with its token to read again", () => {
    assert.deepStrictEqual(loadedOf([AsyncResult.fail<string, Page<number>>("boom")], [""]), {
      items: undefined,
      failed: true,
      more: "failed",
      next: null,
      failedToken: ""
    })
  })

  it("a page with more after it: its items and the next token", () => {
    assert.deepStrictEqual(loadedOf([first], [""]), {
      items: [1, 2],
      failed: false,
      more: "idle",
      next: "2",
      failedToken: null
    })
  })

  it("a later page loading: the items so far", () => {
    assert.deepStrictEqual(loadedOf([first, AsyncResult.initial()], ["", "2"]), {
      items: [1, 2],
      failed: false,
      more: "loading",
      next: null,
      failedToken: null
    })
  })

  it("a later page failed: the items so far, and its token", () => {
    assert.deepStrictEqual(loadedOf([first, AsyncResult.fail<string, Page<number>>("boom")], ["", "2"]), {
      items: [1, 2],
      failed: false,
      more: "failed",
      next: null,
      failedToken: "2"
    })
  })

  it("every page loaded: all the items, done", () => {
    assert.deepStrictEqual(loadedOf([first, last], ["", "2"]), {
      items: [1, 2, 3],
      failed: false,
      more: "done",
      next: null,
      failedToken: null
    })
  })
})
