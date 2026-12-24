import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { UsageBar } from "../../../../src/tide/settings/usage-bar.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const PARTS = (drafts: number, posts: number) => [
  { key: "drafts", label: "Draft images", value: drafts, colour: "var(--color-chart-1)" },
  { key: "posts", label: "Your posts' images", value: posts, colour: "var(--color-chart-2)" }
]

// What the bar says beside the total, and the colour each part fills.
const barOf = async (drafts: number, posts: number) => {
  const host = document.createElement("div")
  await act(async () => mount(host).render(<UsageBar parts={PARTS(drafts, posts)} limit={100} format={String} />))
  const meter = host.querySelector("[role=meter]")!
  return {
    status: meter.previousElementSibling!.lastElementChild!.textContent,
    fills: [...meter.children].map((segment) => (segment as HTMLElement).style.background)
  }
}

describe("UsageBar", () => {
  it("keeps each part's colour while there is room", async () => {
    assert.deepStrictEqual(await barOf(20, 40), {
      status: "60% used",
      fills: ["var(--color-chart-1)", "var(--color-chart-2)"]
    })
  })

  it("turns amber near the limit, and says so", async () => {
    const bar = await barOf(30, 55)

    assert.strictEqual(bar.status, "85% used, near the limit")
    assert.isTrue(bar.fills.every((fill) => fill.includes("var(--color-warning)")), bar.fills.join(" "))
  })

  it("turns red when full, and says so", async () => {
    const bar = await barOf(40, 60)

    assert.strictEqual(bar.status, "100% used, limit reached")
    assert.isTrue(bar.fills.every((fill) => fill.includes("var(--color-danger)")), bar.fills.join(" "))
  })

  it("says when it is over the limit, rather than 100%", async () => {
    assert.strictEqual((await barOf(50, 62)).status, "112% used, over the limit")
  })

  it("never rounds up to a full bar it isn't", async () => {
    assert.strictEqual((await barOf(49, 50.6)).status, "99% used, near the limit")
  })
})
