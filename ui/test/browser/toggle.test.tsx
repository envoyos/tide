import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { ToggleGroup, ToggleGroupItem } from "../../src/toggle-group.tsx"
import { Toggle } from "../../src/toggle.tsx"
import "./kit.css"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("Toggle", () => {
  it("shows the focus ring on a pressed outline toggle", async () => {
    await act(async () =>
      mount(document.createElement("div")).render(
        <Toggle variant="outline" defaultPressed>
          Bold
        </Toggle>
      )
    )
    await userEvent.keyboard("{Tab}")
    const pressed = document.activeElement as HTMLElement

    assert.strictEqual(pressed.getAttribute("aria-pressed"), "true")
    // The 4px outer shadow of --shadow-focus, once the transition settles.
    await vi.waitFor(() => assert.include(getComputedStyle(pressed).boxShadow, "0px 0px 0px 4px"))
  })
})

describe("ToggleGroup", () => {
  it("shows the focus ring on a pressed joined toggle", async () => {
    await act(async () =>
      mount(document.createElement("div")).render(
        <ToggleGroup variant="outline" defaultValue={["left"]} aria-label="Alignment">
          <ToggleGroupItem value="left">Left</ToggleGroupItem>
          <ToggleGroupItem value="right">Right</ToggleGroupItem>
        </ToggleGroup>
      )
    )
    await userEvent.keyboard("{Tab}")
    const pressed = document.activeElement as HTMLElement

    assert.strictEqual(pressed.getAttribute("aria-pressed"), "true")
    // Joined toggles draw the ring inset, 2px wide, so the next toggle can't cover it.
    await vi.waitFor(() => assert.include(getComputedStyle(pressed).boxShadow, "0px 0px 0px 2px inset"))
  })
})
