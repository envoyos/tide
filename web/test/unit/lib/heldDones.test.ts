import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"
import { Effect } from "effect"
import { holdDone, keepHeldDones, releaseDone, scopeDones, takeKeptDones } from "../../../src/lib/heldDones.ts"
import { rememberRoute, restoreRoute } from "../../../src/lib/returnRoute.ts"

const done = {
  accountId: AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8ha"),
  xUserId: XUserId.make("12345"),
  handle: "ana"
}
const NOW = Date.UTC(2026, 11, 14, 12)

// A tab: its page events and its session storage.
const page = new EventTarget()
const stored = new Map<string, string>()

beforeEach(() => {
  vi.useFakeTimers()
  scopeDones("installation:owner:1")
  stored.clear()
  vi.stubGlobal("window", page)
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key)
  })
})

afterEach(() => {
  releaseDone("a")
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("holdDone", () => {
  it("sends once Undo's time is over", () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)

    vi.advanceTimersByTime(5_999)
    assert.strictEqual(send.mock.calls.length, 0)
    vi.advanceTimersByTime(1)
    assert.strictEqual(send.mock.calls.length, 1)
  })

  it("Undo in time: never sent", () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)

    assert.isTrue(releaseDone("a"))
    vi.advanceTimersByTime(6_000)
    assert.strictEqual(send.mock.calls.length, 0)
  })

  it("Undo after it was sent: too late", () => {
    holdDone("a", done, 6_000, () => {})
    vi.advanceTimersByTime(6_000)

    assert.isFalse(releaseDone("a"))
  })

  it("the page going away: sent at once, and only once", () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)

    page.dispatchEvent(new Event("pagehide"))
    vi.advanceTimersByTime(6_000)
    assert.strictEqual(send.mock.calls.length, 1)
  })
})

describe("keepHeldDones", () => {
  it("signing in again: kept unsent for the next session, which takes it once", () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)

    keepHeldDones(NOW)
    vi.advanceTimersByTime(6_000)

    assert.strictEqual(send.mock.calls.length, 0)
    assert.deepStrictEqual(takeKeptDones(NOW + 60_000), [{ key: "a", done }])
    assert.deepStrictEqual(takeKeptDones(NOW + 60_000), [])
  })

  it("taken more than 15 minutes later: dropped, since they may have written again", () => {
    holdDone("a", done, 6_000, () => {})
    keepHeldDones(NOW)

    assert.deepStrictEqual(takeKeptDones(NOW + 15 * 60_000 + 1), [])
  })

  it("nothing usable stored: nothing taken", () => {
    stored.set("tide.heldDones", "not json")

    assert.deepStrictEqual(takeKeptDones(NOW), [])
  })
})

it("never replays a held action into another installation or trial", () => {
  const send = vi.fn()
  holdDone("a", done, 6000, send)
  keepHeldDones(NOW)
  scopeDones("next:owner:1")
  assert.deepStrictEqual(takeKeptDones(NOW), [])
  holdDone("a", done, 6000, send)
  scopeDones()
  page.dispatchEvent(new Event("pagehide"))
  vi.advanceTimersByTime(7000)
  assert.strictEqual(send.mock.calls.length, 0)
})

it("restores a return URL once for the same owner, and drops it on a switch", () => {
  const origin = "https://tide.example.org"
  const home = { origin, pathname: "/", href: origin + "/" }
  const route = origin + "/library?q=private"
  const replaceState = vi.fn()
  vi.stubGlobal("history", { replaceState })
  vi.stubGlobal("location", home)
  const restore = (owner?: string) => Effect.runSync(restoreRoute(owner))
  const keep = () => {
    restore("one")
    vi.stubGlobal("location", { ...home, href: route })
    rememberRoute()
    vi.stubGlobal("location", home)
  }
  keep()
  restore("two")
  keep()
  restore()
  restore("one")
  assert.strictEqual(replaceState.mock.calls.length, 0)
  keep()
  restore("one")
  restore("one")
  assert.deepStrictEqual(replaceState.mock.calls, [[null, "", route]])
})
