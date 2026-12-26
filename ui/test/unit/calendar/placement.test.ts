import { assert, describe, it } from "@effect/vitest"

import { firstSlot, stepSlot } from "../../../src/tide/calendar/placement.ts"
import { wallTime } from "../../../src/tide/calendar/time-zone.ts"

/** A time in December 2026 on the calendar's clock. */
const at = (day: number, hour = 0, minute = 0) => wallTime(2026, 11, day, hour * 60 + minute)

const GRID = { dayStartHour: 6, dayEndHour: 24, snapMinutes: 15 }
const WEEK = Array.from({ length: 7 }, (_, index) => at(7 + index))

describe("firstSlot", () => {
  it.each([
    ["today shown: the next quarter hour after now", at(10, 14, 7), at(10, 14, 15)],
    ["exactly on a quarter hour: the next one", at(10, 14, 15), at(10, 14, 30)],
    ["before the grid opens: its first slot today", at(10, 3, 0), at(10, 6, 0)],
    ["after the last slot: 09:00 on the first day", at(10, 23, 50), at(7, 9, 0)],
    ["another week: 09:00 on its first day", at(20, 12, 0), at(7, 9, 0)]
  ])("%s", (_, now, expected) => {
    assert.deepStrictEqual(firstSlot(WEEK, now, GRID), expected)
  })

  it("a grid opening after 09:00: its first hour", () => {
    assert.deepStrictEqual(
      firstSlot(WEEK, at(20), { ...GRID, dayStartHour: 10 }),
      at(7, 10, 0)
    )
  })
})

describe("stepSlot", () => {
  const slot = at(10, 14, 30)

  it.each([
    ["up: 15 minutes earlier", "ArrowUp", at(10, 14, 15)],
    ["down: 15 minutes later", "ArrowDown", at(10, 14, 45)],
    ["left: the day before", "ArrowLeft", at(9, 14, 30)],
    ["right: the day after", "ArrowRight", at(11, 14, 30)],
    ["any other key: nothing", "Tab", null]
  ])("%s", (_, key, expected) => {
    assert.deepStrictEqual(stepSlot(slot, key, GRID), expected)
  })

  it.each([
    ["up from the first slot: nothing", at(10, 6, 0), "ArrowUp"],
    ["down from the last slot: nothing", at(10, 23, 45), "ArrowDown"]
  ])("%s", (_, from, key) => {
    assert.strictEqual(stepSlot(from, key, GRID), null)
  })
})
