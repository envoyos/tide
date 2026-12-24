import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"

import { AskComposer } from "../../../../src/tide/ask/ask-composer.tsx"
import "../../kit.css"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const NOTHING = () => undefined
const FOLLOW_UPS = ["Shorter", "As a thread", "From another account", "More direct", "Add a question"]

// How far each edge of the chip row fades, as the row's mask draws it.
const fades = (row: HTMLElement) => {
  const style = getComputedStyle(row)
  return [style.getPropertyValue("--fade-start"), style.getPropertyValue("--fade-end")]
}

describe("AskComposer", () => {
  it("fades the edge of the follow-ups that runs past the field, and only that edge", async () => {
    const host = document.createElement("div")
    host.style.width = "240px"
    await act(async () =>
      mount(host).render(
        <AskComposer running={false} onSend={NOTHING} onStop={NOTHING} followUps={FOLLOW_UPS} onFollowUp={NOTHING} />
      )
    )
    const row = host.querySelector<HTMLElement>("button")!.parentElement!

    await vi.waitFor(() => assert.deepStrictEqual(fades(row), ["0px", "24px"]))
    row.scrollLeft = row.scrollWidth
    await vi.waitFor(() => assert.deepStrictEqual(fades(row), ["24px", "0px"]))
  })
})
