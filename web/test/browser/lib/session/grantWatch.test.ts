import { afterEach, assert, describe, expect, it, vi } from "@effect/vitest"
import { Effect } from "effect"
import { type GrantEnd, watchGrant } from "../../../../src/lib/session/grantWatch.ts"
import type { Session } from "../../../../src/lib/session/session.ts"

type Signed = Parameters<typeof watchGrant>[1]
type Identity = Signed | GrantEnd | "unavailable"

const signed = { actor: { id: "owner" }, installation: "installation", revision: "1", csrf: "csrf" } as Signed
const otherOwner = { ...signed, actor: { ...signed.actor, id: "other" } } as Signed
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
  const close = vi.fn<Session["close"]>()
  const watching = Effect.runFork(watchGrant(effect, signed, { close }, { end, reload }))
  stop = () => watching.interruptUnsafe()
  return { close, end, reload }
}

afterEach(() => {
  stop()
  document.body.hidden = false
})

describe("watchGrant", () => {
  it("returning to the tab while offline: keeps the app hidden, then shows it once the server answers", async () => {
    const { effect, reads } = serve("unavailable", signed)
    const { close, end, reload } = watch(effect)

    leaveTab()
    returnToTab()
    await expect.poll(reads).toBe(1)
    assert.isTrue(document.body.hidden)

    await expect.poll(() => document.body.hidden, { timeout: 3_000 }).toBe(false)
    assert.strictEqual(reads(), 2)
    assert.strictEqual(close.mock.calls.length + end.mock.calls.length + reload.mock.calls.length, 0)
  })

  it("returning to a tab whose session ended: shows the screen that says so", async () => {
    const { effect } = serve("signedOut")
    const { end } = watch(effect)

    leaveTab()
    returnToTab()

    await expect.poll(() => end.mock.calls).toStrictEqual([["signedOut"]])
    assert.isFalse(document.body.hidden)
  })

  it.each(
    [
      ["the session ended: the same owner may sign in again", "signedOut", true],
      ["a guest now: someone else", "guest", false],
      ["another owner", otherOwner, false],
      ["a new release for the same owner", { ...signed, revision: "2" }, true],
      ["the same owner signed in again", { ...signed, csrf: "next" }, true]
    ] as const
  )("%s", async (_, answer, sameOwner) => {
    const { close } = watch(serve(answer).effect)

    window.dispatchEvent(new Event("focus"))

    await expect.poll(() => close.mock.calls).toStrictEqual([[{ sameOwner }]])
  })
})
