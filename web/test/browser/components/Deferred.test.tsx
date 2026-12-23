import { afterEach, describe, expect, it, vi } from "@effect/vitest"
import { act, useState } from "react"
import { page } from "vitest/browser"

import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

// The page reaches idle when the test says so; `idle` waits for it once per page, so this runs before the module loads.
let reachIdle = () => {}
vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
  reachIdle = callback
  return 1
})
const { idle } = await import("../../../src/components/Deferred.tsx")

// A sidebar menu as the shell defers it; each test makes its own, since a loaded piece stays loaded.
const picker = () => {
  const Menu = idle(
    async () => ({ pressed }: { readonly pressed: boolean; readonly onPress: () => void }) => (
      <p>{pressed ? "Menu, opened from its stand-in" : "Menu"}</p>
    ),
    ({ onPress }) => <button type="button" onClick={onPress}>Accounts</button>
  )
  return function Picker() {
    const [pressed, setPressed] = useState(false)
    return <Menu now={pressed} pressed={pressed} onPress={() => setPressed(true)} />
  }
}

describe("idle", () => {
  it("a stand-in pressed before the page is idle: loads the piece at once and opens it", async () => {
    const Picker = picker()
    await act(async () => mount(document.createElement("div")).render(<Picker />))

    // A DOM click, not userEvent: Playwright finds the test frame by name, and at a file's first moments on a cold run it
    // can still hold the previous file's frame, which the next step detaches.
    const standIn = page.getByRole("button", { name: "Accounts" }).element()
    await act(async () => standIn.dispatchEvent(new MouseEvent("click", { bubbles: true })))

    await expect.element(page.getByText("Menu, opened from its stand-in")).toBeVisible()
  })

  it("an untouched stand-in: stays until the page is idle, then the piece takes its place", async () => {
    const Picker = picker()
    await act(async () => mount(document.createElement("div")).render(<Picker />))
    await expect.element(page.getByRole("button", { name: "Accounts" })).toBeVisible()

    await act(async () => reachIdle())

    await expect.element(page.getByText("Menu", { exact: true })).toBeVisible()
    await expect.element(page.getByRole("button", { name: "Accounts" })).not.toBeInTheDocument()
  })
})
