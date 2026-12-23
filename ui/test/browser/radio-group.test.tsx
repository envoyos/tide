import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { RadioCard, RadioGroup } from "../../src/radio-group.tsx"
import "./kit.css"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(async () => {
  await unmountAll()
  delete document.documentElement.dataset.accent
})

// Channels of an `rgb()` or `color(srgb …)` computed colour, 0 to 1.
const channels = (colour: string) => {
  const values = colour.match(/[\d.]+/g)!.map(Number)
  return colour.startsWith("rgb") ? values.slice(0, 3).map((value) => value / 255) : values.slice(0, 3)
}

const luminance = (colour: string) => {
  const [r, g, b] = channels(colour).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

const renderPlan = () =>
  act(async () =>
    mount(document.createElement("div")).render(
      <RadioGroup defaultValue="team" aria-label="Plan">
        <RadioCard value="solo" title="Solo" />
        <RadioCard value="team" title="Team" />
      </RadioGroup>
    )
  )

describe("RadioCard", () => {
  it("shows the focus ring on the checked card", async () => {
    await renderPlan()
    await userEvent.keyboard("{Tab}")
    const checked = document.activeElement as HTMLElement

    assert.strictEqual(checked.getAttribute("aria-checked"), "true")
    // The ring is the 4px outer shadow of --shadow-focus, beside the checked card's inset ring, once the transition
    // settles.
    await vi.waitFor(() => assert.include(getComputedStyle(checked).boxShadow, "0px 0px 0px 4px"))
  })

  it("keeps the focus ring at 3:1 on white with the yellow accent", async () => {
    document.documentElement.dataset.accent = "yellow"
    await renderPlan()
    await userEvent.keyboard("{Tab}")
    const checked = document.activeElement as HTMLElement

    // The outer ring is the last colour before "0px 0px 0px 4px" once the transition settles.
    await vi.waitFor(() => {
      const ring = getComputedStyle(checked).boxShadow.match(/((?:rgb|color)\([^)]*\)) 0px 0px 0px 4px/)
      assert.isAtLeast(contrast(ring![1]!, "rgb(255, 255, 255)"), 3)
    })
  })
})
