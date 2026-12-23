import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Chart } from "../../src/chart.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("Chart", () => {
  it("keeps a curve between the points it joins", async () => {
    const host = document.createElement("div")
    host.style.width = "400px"
    // A gentle rise, then a jump: an averaged tangent at the middle point dips the first segment below zero.
    await act(async () =>
      mount(host).render(
        <Chart
          type="line"
          label="Signups"
          labels={["Mon", "Tue", "Wed"]}
          series={[{ key: "signups", label: "Signups", values: [0, 1, 100] }]}
        />
      )
    )
    const line = [...host.querySelectorAll("path")].find((path) => path.getAttribute("d")?.includes("C"))!
    const start = Number(/^M[^,]+,([^C]+)/.exec(line.getAttribute("d")!)![1])
    const box = line.getBBox()

    // The first point is the lowest, so nothing of the line may sit below it.
    assert.closeTo(box.y + box.height, start, 0.01)
  })
})
