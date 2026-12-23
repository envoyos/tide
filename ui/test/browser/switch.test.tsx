import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Switch } from "../../src/switch.tsx"
import "./kit.css"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("Switch", () => {
  it("moves the checked thumb left in right-to-left text, at every size", async () => {
    const host = Object.assign(document.createElement("div"), { dir: "rtl" })
    await act(async () =>
      mount(host).render(
        <>
          <Switch size="sm" defaultChecked aria-label="Small" />
          <Switch size="md" defaultChecked aria-label="Medium" />
          <Switch size="lg" defaultChecked aria-label="Large" />
        </>
      )
    )

    // The thumbs mount checked, so no transition runs before the measurement.
    const insets = [...host.querySelectorAll("[role=switch]")].map((track) =>
      Math.round(track.firstElementChild!.getBoundingClientRect().left - track.getBoundingClientRect().left)
    )

    // Each thumb rests 2px in from its track's left edge.
    assert.deepStrictEqual(insets, [2, 2, 2])
  })

  it("takes taps 24px tall at the small size", async () => {
    const host = Object.assign(document.createElement("div"), { style: "padding:16px" })
    await act(async () => mount(host).render(<Switch size="sm" aria-label="Sync" />))
    const track = host.querySelector<HTMLElement>("[role=switch]")!
    const { left, width, top, bottom } = track.getBoundingClientRect()
    const x = left + width / 2

    assert.deepStrictEqual(
      [document.elementFromPoint(x, top - 3.5), document.elementFromPoint(x, bottom + 3.5)],
      [track, track]
    )
  })
})
