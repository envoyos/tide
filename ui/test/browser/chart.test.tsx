import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Chart, Sparkline } from "../../src/chart.tsx"
import { TimeChart } from "../../src/tide/charts/time-chart.tsx"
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

describe("Sparkline", () => {
  it("draws an empty surface at its height for fewer than two values", async () => {
    const host = document.createElement("div")
    await act(async () => mount(host).render(<Sparkline values={[4]} height={40} label="Followers" />))
    const surface = host.firstElementChild!

    assert.deepStrictEqual(
      [host.querySelector("path"), surface.getBoundingClientRect().height, surface.getAttribute("aria-hidden")],
      [null, 40, "true"]
    )
  })
})

describe("TimeChart", () => {
  it("writes each value axis label once, for a narrow range of large counts", async () => {
    const host = document.createElement("div")
    host.style.width = "600px"
    const values = [4_717, 4_731, 4_760, 4_772, 4_779, 4_790, 4_821]
    const points = values.map((value, day) => ({ value, label: `${day + 18} Dec` }))
    await act(async () =>
      mount(host).render(<TimeChart title="Followers" ranges={[{ id: "7D", description: "", points }]} />)
    )
    const labels = [...host.querySelectorAll("svg text")].map((text) => text.textContent ?? "").filter((text) =>
      !text.includes("Dec")
    )

    assert.deepStrictEqual(labels, ["4,750", "4,800"])
  })
})
