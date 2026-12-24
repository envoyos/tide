import { afterEach, assert, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { act } from "react"
import { page } from "vitest/browser"

import { TrialBoundary } from "../../../src/features/trial/screens/TrialBoundary.tsx"
import { holdDate, NOW } from "../../utils/FixedTime.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => holdDate())
afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
})

const initial = {
  workspace: {
    id: "7d1f5c3e-8a4b-4c2d-9e6f-1a2b3c4d5e6f",
    expires: NOW + 3_600_000,
    writable: true,
    revision: 0,
    drafts: []
  },
  csrf: "csrf",
  installation: "2b4c6d8e-1f3a-4b5c-8d7e-9f0a1b2c3d4e",
  actor: "5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9",
  grantRevision: 1
}
const session = {
  status: 200,
  body: {
    actor: { id: initial.actor, kind: "guest", fresh: false },
    csrf: initial.csrf,
    installation: initial.installation,
    grant: {
      id: initial.workspace.id,
      workspace: "trial",
      actions: [],
      tester: true,
      expires: initial.workspace.expires,
      revision: initial.grantRevision
    },
    revision: 1,
    name: "Tide"
  }
}

const open = async () => {
  const close = vi.fn<(reason: "signedOut" | "guest") => void>()
  await act(async () => mount(document.createElement("div")).render(<TrialBoundary initial={initial} close={close} />))
  return close
}

describe("TrialBoundary", () => {
  it("a check the network drops: says it is reconnecting, tries again and keeps the trial", async () => {
    await serve("/auth/session", null, session)
    const close = await open()

    window.dispatchEvent(new Event("focus"))
    await expect.element(page.getByRole("status").filter({ hasText: "Reconnecting" })).toBeVisible()

    await expect.poll(() => answered("/auth/session"), { timeout: 3_000 }).toBe(2)
    await expect.element(page.getByText("Reconnecting")).not.toBeInTheDocument()
    assert.strictEqual(close.mock.calls.length, 0)
  })

  it("a check the server refuses as signed out: ends the trial for signing in again", async () => {
    await serve("/auth/session", { status: 401 })
    const close = await open()

    window.dispatchEvent(new Event("focus"))
    await expect.poll(() => close.mock.calls).toStrictEqual([["signedOut"]])
  })
})
