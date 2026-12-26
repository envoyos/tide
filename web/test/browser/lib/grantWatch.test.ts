import { afterEach, assert, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"
import { Effect } from "effect"
import { type GrantEnd, watchGrant } from "../../../src/lib/grantWatch.ts"
import { holdDone, releaseDone, scopeDones, takeKeptDones } from "../../../src/lib/heldDones.ts"
import { holdDate, NOW } from "../../utils/FixedTime.ts"

type Session = Parameters<typeof watchGrant>[1]
type Identity = Session | GrantEnd | "unavailable"

const session = { actor: { id: "owner" }, installation: "installation", revision: "1", csrf: "csrf" } as Session
const otherOwner = { ...session, actor: { ...session.actor, id: "other" } } as Session
const done = {
  accountId: AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8ha"),
  xUserId: XUserId.make("12345"),
  handle: "ana"
}

// A headless page is never hidden, so the tab leaves and comes back through the back-forward cache.
const leaveTab = () => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }))
const returnToTab = () => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))

// The server's answers, in order; the last one repeats.
const serve = (...answers: ReadonlyArray<Identity>) => {
  let reads = 0
  const effect = Effect.sync(() => answers[Math.min(reads++, answers.length - 1)]!)
  return { effect, reads: () => reads }
}

let stop = () => {}
const watch = (effect: Effect.Effect<Identity>) => {
  const end = vi.fn<(reason: GrantEnd) => void>()
  const reload = vi.fn<() => void>()
  const watching = Effect.runFork(watchGrant(effect, session, { end, reload }))
  stop = () => watching.interruptUnsafe()
  return { end, reload }
}

beforeEach(() => {
  holdDate()
  scopeDones("installation:owner")
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  stop()
  releaseDone("a")
  document.body.hidden = false
})

describe("watchGrant", () => {
  it("returning to the tab while offline: keeps the app hidden, then shows it once the server answers", async () => {
    const { effect, reads } = serve("unavailable", session)
    const { end, reload } = watch(effect)

    leaveTab()
    returnToTab()
    await expect.poll(reads).toBe(1)
    assert.isTrue(document.body.hidden)

    await expect.poll(() => document.body.hidden, { timeout: 3_000 }).toBe(false)
    assert.strictEqual(reads(), 2)
    assert.strictEqual(end.mock.calls.length + reload.mock.calls.length, 0)
  })

  it("returning to a tab whose session ended: shows the screen that says so", async () => {
    const { effect } = serve("signedOut")
    const { end } = watch(effect)

    leaveTab()
    returnToTab()

    await expect.poll(() => end.mock.calls).toStrictEqual([["signedOut"]])
    assert.isFalse(document.body.hidden)
  })

  it("a new release for the same owner: Dones still in their Undo time go to the next page, unsent", async () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)
    const { effect } = serve({ ...session, revision: "2" })
    const { reload } = watch(effect)

    window.dispatchEvent(new Event("focus"))
    await expect.poll(() => reload.mock.calls.length).toBe(1)
    window.dispatchEvent(new Event("pagehide"))
    assert.strictEqual(send.mock.calls.length, 0)

    scopeDones("installation:owner")
    assert.deepStrictEqual(takeKeptDones(NOW), [{ key: "a", done }])
  })

  it("another owner: Dones still in their Undo time are dropped", async () => {
    const send = vi.fn()
    holdDone("a", done, 6_000, send)
    const { effect } = serve(otherOwner)
    const { reload } = watch(effect)

    window.dispatchEvent(new Event("focus"))
    await expect.poll(() => reload.mock.calls.length).toBe(1)
    window.dispatchEvent(new Event("pagehide"))
    assert.strictEqual(send.mock.calls.length, 0)
    assert.deepStrictEqual(takeKeptDones(NOW), [])
  })
})
