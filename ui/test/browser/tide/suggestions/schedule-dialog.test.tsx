import { afterEach, assert, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { ScheduleDialog, type ScheduleSlot } from "../../../../src/tide/suggestions/schedule-dialog.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const HOUR = 3_600_000
const NOW = Date.UTC(2026, 11, 10, 9)
// A day and two days ahead, so the dialog, which reads the clock as it opens, finds them still to come.
const SOONER: ScheduleSlot = { at: new Date(NOW + 24 * HOUR), activity: 3 }
const LATER: ScheduleSlot = { at: new Date(NOW + 48 * HOUR), activity: 1 }

beforeEach(() => {
  vi.setSystemTime(NOW)
})

afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
})

const SLOTS = [SOONER, LATER]

const render = async (
  until: Date | null,
  onSchedule: (at: Date) => boolean | PromiseLike<boolean> = vi.fn(() => true),
  onOpenChange = vi.fn()
) => {
  const root = mount(document.createElement("div"))
  await act(async () =>
    root.render(
      <ScheduleDialog
        open
        onOpenChange={onOpenChange}
        slots={SLOTS}
        until={until}
        timeZone="UTC"
        onSchedule={onSchedule}
      />
    )
  )
  const slots = [...document.querySelectorAll<HTMLButtonElement>("[role=dialog] fieldset button")]
  const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>("[role=dialog] button")]
      .find((element) => element.textContent?.trim() === name)!
  return { onSchedule: vi.mocked(onSchedule), slots, button }
}

describe("ScheduleDialog", () => {
  it("schedules at the best time picked", async () => {
    const { onSchedule, slots, button } = await render(null)

    await userEvent.click(slots[0]!)
    await userEvent.click(button("Schedule"))

    assert.deepStrictEqual(onSchedule.mock.calls, [[SOONER.at]])
  })

  it("schedules a reminder after the original expiry", async () => {
    const { slots, button, onSchedule } = await render(SOONER.at)
    await userEvent.click(slots[1]!)
    await userEvent.click(button("Schedule"))

    assert.deepStrictEqual(onSchedule.mock.calls, [[LATER.at]])
  })

  it("a schedule that fails stays open on the time picked, says so, and can be tried again", async () => {
    const onOpenChange = vi.fn()
    const { slots, button } = await render(null, () => Promise.reject(new Error("offline")), onOpenChange)

    await userEvent.click(slots[1]!)
    await userEvent.click(button("Schedule"))

    await expect.poll(() => document.querySelector("[role=dialog] [role=alert]")?.textContent).toBe(
      "That didn't go through. Try again."
    )
    assert.deepStrictEqual(
      [slots[1]!.getAttribute("aria-pressed"), button("Schedule").disabled, onOpenChange.mock.calls],
      ["true", false, []]
    )
  })
})
