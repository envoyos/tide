import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"

import { type HeldDones, holdDones } from "../../../../src/lib/session/heldDones.ts"

const done = {
  accountId: AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8ha"),
  xUserId: XUserId.make("12345"),
  handle: "ana"
}
const NOW = Date.UTC(2026, 11, 14, 12)

// A tab: its page events and its session storage.
const page = new EventTarget()
const stored = new Map<string, string>()
let dones: HeldDones

beforeEach(() => {
  vi.useFakeTimers()
  stored.clear()
  vi.stubGlobal("window", page)
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key)
  })
  dones = holdDones("installation:owner")
})

afterEach(() => {
  dones.discard()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("hold", () => {
  it("sends once Undo's time is over", () => {
    const send = vi.fn()
    dones.hold("a", done, 6_000, send)

    vi.advanceTimersByTime(5_999)
    const early = send.mock.calls.length
    vi.advanceTimersByTime(1)

    assert.deepStrictEqual([early, send.mock.calls.length], [0, 1])
  })

  it("Undo in time: never sent", () => {
    const send = vi.fn()
    dones.hold("a", done, 6_000, send)

    const released = dones.release("a")
    vi.advanceTimersByTime(6_000)

    assert.deepStrictEqual([released, send.mock.calls.length], [true, 0])
  })

  it("Undo after it was sent: too late", () => {
    dones.hold("a", done, 6_000, () => {})
    vi.advanceTimersByTime(6_000)

    assert.isFalse(dones.release("a"))
  })

  it("the page going away: sent at once, and only once", () => {
    const send = vi.fn()
    dones.hold("a", done, 6_000, send)

    page.dispatchEvent(new Event("pagehide"))
    const leaving = send.mock.calls.length
    vi.advanceTimersByTime(6_000)

    assert.deepStrictEqual([leaving, send.mock.calls.length], [1, 1])
  })
})

describe("keep", () => {
  it("signing in again: kept unsent for the next session, which takes it once", () => {
    const send = vi.fn()
    dones.hold("a", done, 6_000, send)

    dones.keep(NOW)
    vi.advanceTimersByTime(6_000)

    assert.strictEqual(send.mock.calls.length, 0)
    assert.deepStrictEqual(dones.takeKept(NOW + 60_000), [{ key: "a", done }])
    assert.deepStrictEqual(dones.takeKept(NOW + 60_000), [])
  })

  it("taken more than 15 minutes later: dropped, since they may have written again", () => {
    dones.hold("a", done, 6_000, () => {})
    dones.keep(NOW)

    assert.deepStrictEqual(dones.takeKept(NOW + 15 * 60_000 + 1), [])
  })

  it("another owner: takes none of them", () => {
    dones.hold("a", done, 6_000, () => {})
    dones.keep(NOW)

    assert.deepStrictEqual(holdDones("installation:other").takeKept(NOW), [])
  })

  it("nothing usable stored: nothing taken", () => {
    stored.set("tide.heldDones", "not json")

    assert.deepStrictEqual(dones.takeKept(NOW), [])
  })
})
