import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { DonutChart } from "../../src/donut-chart.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const SEGMENTS = [
  { key: "replies", label: "Replies", value: 30 },
  { key: "posts", label: "Posts", value: 10 }
] as const

describe("DonutChart", () => {
  it("pins a legend row's highlight when pressed, and only then reports it pressed", async () => {
    const host = document.createElement("div")
    await act(async () => mount(host).render(<DonutChart label="Posts by kind" segments={SEGMENTS} />))
    const replies = [...host.querySelectorAll("li button")].find((row) => row.textContent?.includes("Replies"))!
    const pressed = () => replies.getAttribute("aria-pressed")

    await act(async () => (replies as HTMLElement).focus())
    const focused = pressed()
    await userEvent.click(replies)
    await act(async () => (replies as HTMLElement).blur())

    // The centre's spoken text: the value, then its label.
    const centre = [...host.querySelectorAll("[torph-sr]")].slice(0, 2).map((text) => text.textContent)
    assert.deepStrictEqual([focused, pressed(), centre], ["false", "true", ["30", "Replies"]])
  })
})
