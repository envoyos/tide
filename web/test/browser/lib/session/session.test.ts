import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"
import { NOW } from "@envoyos/tide-preview/testing/FixedTime"

import { heldDonesAtom, openSession, type Owner, routeScope } from "../../../../src/lib/session/session.ts"

const owner: Owner = { installation: "installation", actor: "owner", revision: "1", csrf: "csrf" }
const done = {
  accountId: AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8ha"),
  xUserId: XUserId.make("12345"),
  handle: "ana"
}

// The session the page opened, with a Done still in its Undo time.
const holding = () => {
  const send = vi.fn()
  const session = openSession(owner)
  session.registry.get(heldDonesAtom).hold("a", done, 6_000, send)
  return { send, session }
}

const keptFor = (next: Owner) => {
  const session = openSession(next)
  const kept = session.registry.get(heldDonesAtom).takeKept(NOW)
  session.close({ sameOwner: false })
  return kept.map(({ key }) => key)
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  sessionStorage.clear()
})

describe("closing a session", () => {
  it("the same owner coming back: their Dones and their page wait for them, unsent", () => {
    const { send, session } = holding()

    session.close({ sameOwner: true })
    window.dispatchEvent(new Event("pagehide"))
    vi.advanceTimersByTime(6_000)

    assert.strictEqual(send.mock.calls.length, 0)
    assert.deepStrictEqual(JSON.parse(sessionStorage.getItem("tide.returnRoute")!), {
      owner: routeScope(owner),
      href: location.href
    })
    // A new release still sends what the last one held.
    assert.deepStrictEqual(keptFor({ ...owner, revision: "2" }), ["a"])
  })

  it("someone else coming: nothing of the session is sent or left behind", () => {
    const { send, session } = holding()

    session.close({ sameOwner: false })
    window.dispatchEvent(new Event("pagehide"))
    vi.advanceTimersByTime(6_000)

    assert.strictEqual(send.mock.calls.length, 0)
    assert.strictEqual(sessionStorage.length, 0)
  })

  it("seen to end again before the page is gone: what it kept stays", () => {
    const { session } = holding()

    session.close({ sameOwner: true })
    session.close({ sameOwner: true })

    assert.deepStrictEqual(keptFor(owner), ["a"])
  })
})
