import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { FormatProvider } from "../../../../src/format-provider.tsx"
import { WeekHeatmap } from "../../../../src/tide/charts/week-heatmap.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const SLOTS = [{ weekday: 1, hour: 21, activity: 10 }, { weekday: 2, hour: 9, activity: 5 }]
const BEST = [{ weekday: 1, hour: 21 }, { weekday: 2, hour: 9 }]

const readingOf = async (hourCycle: "h23" | "h12") => {
  const host = document.createElement("div")
  // An earlier test file can leave the pointer where a cell renders, and hovering a cell reads that cell instead.
  host.style.pointerEvents = "none"
  const root = mount(host)
  await act(async () =>
    root.render(
      <FormatProvider settings={{ hourCycle }}>
        <WeekHeatmap slots={SLOTS} best={BEST} label="Activity" />
      </FormatProvider>
    )
  )
  return {
    output: host.querySelector("output")?.textContent,
    second: host.querySelector("[data-cell='57']")?.getAttribute("aria-label")
  }
}

describe("WeekHeatmap", () => {
  it("names the best hour first, on the owner's clock", async () => {
    assert.deepStrictEqual(await readingOf("h23"), {
      output: "Best: Monday 21:00, 100% of the busiest hour",
      second: "Second best: Tuesday 09:00, 50% of the busiest hour"
    })
    assert.strictEqual((await readingOf("h12")).output, "Best: Monday 9 PM, 100% of the busiest hour")
  })
})
