import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { SpendMeter } from "../../../../src/tide/home/spend-meter.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const spend = (spentMicros: number, capMicros: number | null) => ({ spentMicros, capMicros })

const meterOf = async (props: Parameters<typeof SpendMeter>[0]) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () => root.render(<SpendMeter {...props} />))
  return host.querySelector<HTMLElement>("[data-slot=spend-meter]")
}

describe("SpendMeter", () => {
  it("draws nothing under 80% of both budgets", async () => {
    assert.isNull(await meterOf({ day: spend(79, 100), month: spend(10, 1000) }))
  })

  it("says how much of the fuller budget is used, the month on a tie", async () => {
    const meter = await meterOf({ day: spend(82, 100), month: spend(820, 1000) })

    assert.strictEqual(meter?.textContent, "Models used 82% of this month's budget.")
    assert.isUndefined(meter?.dataset["paused"])
  })

  it("reads a zero cap as paused", async () => {
    const meter = await meterOf({ day: spend(0, 0), month: spend(0, null) })

    assert.strictEqual(meter?.textContent, "Models paused until midnight UTC.")
    assert.strictEqual(meter?.dataset["paused"], "true")
  })
})
