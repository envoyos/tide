import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { page } from "vitest/browser"

import { FormatProvider } from "../../src/format-provider.tsx"
import type { HourCycle } from "../../src/format.ts"
import { TimePicker, type TimePickerProps } from "../../src/time-picker.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const open = async (props: Partial<TimePickerProps> = {}, clock: HourCycle = "h23") => {
  await act(async () =>
    mount(document.createElement("div")).render(
      <FormatProvider settings={{ hourCycle: clock }}>
        <TimePicker aria-label="Time" value={null} onValueChange={() => {}} {...props} />
      </FormatProvider>
    )
  )
  // The listbox is labelled by the trigger too, so the trigger is found by its role.
  const trigger = page.getByRole("combobox", { name: "Time" })
  await trigger.click()
  const options = Array.from(document.querySelectorAll<HTMLElement>("[role=option]"))
  return {
    trigger: trigger.element(),
    names: options.map((option) => option.textContent),
    chosen: options.filter((option) => option.getAttribute("aria-selected") === "true").map((o) => o.textContent)
  }
}

describe("TimePicker", () => {
  it("names times on a 24-hour clock by default", async () => {
    const { names } = await open()

    assert.deepStrictEqual([names[0], names.includes("21:30")], ["00:00", true])
  })

  it("names times on a 12-hour clock when asked", async () => {
    const { names } = await open({ hourCycle: "h12" })

    assert.deepStrictEqual([names[0], names.includes("9:30 PM")], ["12:00 AM", true])
  })

  it("follows the owner's clock from the nearest FormatProvider", async () => {
    const { names } = await open({ value: 21 * 60 + 30 }, "h12")

    assert.deepStrictEqual([names[0], names.includes("9:30 PM")], ["12:00 AM", true])
  })

  it("lists a value between steps so it shows as chosen", async () => {
    const { chosen } = await open({ value: 9 * 60 + 7 })

    assert.deepStrictEqual(chosen, ["09:07"])
  })

  it("wraps minutes past the day, so nothing reads 24:00", async () => {
    const { chosen, trigger } = await open({ value: 24 * 60 })

    assert.deepStrictEqual([chosen, trigger.textContent?.includes("24:00")], [["00:00"], false])
  })

  it("falls back to 15 minutes for a step that isn't a positive whole number", async () => {
    const counts = []
    for (const step of [0, -5, 7.5, Number.NaN]) {
      counts.push((await open({ step })).names.length)
      await unmountAll()
    }

    assert.deepStrictEqual(counts, [96, 96, 96, 96])
  })

  it("offers the last slot of the day when the step doesn't divide it", async () => {
    const { names } = await open({ step: 25 })

    assert.strictEqual(names.at(-1), "23:45")
  })
})
