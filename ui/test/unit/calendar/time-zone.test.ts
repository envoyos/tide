import { afterEach, assert, describe, it, vi } from "@effect/vitest"

import { fromWallClock, toWallClock, wallTime } from "../../../src/tide/calendar/time-zone.ts"

const read = (
  date: Date
) => [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()]

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("toWallClock", () => {
  it("an instant reads Kolkata's clock", () => {
    assert.deepStrictEqual(read(toWallClock(new Date("2026-12-09T20:00:00Z"), "Asia/Kolkata")), [2026, 12, 10, 1, 30])
  })

  it("no zone: the viewer's clock", () => {
    assert.deepStrictEqual(read(toWallClock(new Date(2026, 11, 9, 20, 15))), [2026, 12, 9, 20, 15])
  })

  it("a time the viewer's own clocks skip reads as it is", () => {
    vi.stubEnv("TZ", "America/New_York")
    const instant = new Date("2026-03-08T02:30:00Z")
    const wall = toWallClock(instant, "Europe/London")

    assert.deepStrictEqual(read(wall), [2026, 3, 8, 2, 30])
    assert.strictEqual(fromWallClock(wall, "Europe/London").getTime(), instant.getTime())
  })
})

describe("fromWallClock", () => {
  it("Kolkata's 01:30 is the instant it reads", () => {
    assert.strictEqual(
      fromWallClock(new Date(2026, 11, 10, 1, 30), "Asia/Kolkata").toISOString(),
      "2026-12-09T20:00:00.000Z"
    )
  })

  it("a time New York's clocks skip lands after the gap", () => {
    assert.strictEqual(
      fromWallClock(new Date(2026, 2, 8, 2, 30), "America/New_York").toISOString(),
      "2026-03-08T07:30:00.000Z"
    )
  })

  it.each([
    ["the first of the two without where it moved from", undefined, "05:30"],
    ["still the second for a post moved from after the change", "2026-11-01T18:00:00Z", "06:30"],
    ["still the first for a post moved from before it", "2026-10-31T18:00:00Z", "05:30"]
  ])("a time New York's clocks show twice is %s", (_, from, time) => {
    assert.strictEqual(
      fromWallClock(wallTime(2026, 10, 1, 90), "America/New_York", from === undefined ? undefined : Date.parse(from))
        .toISOString(),
      `2026-11-01T${time}:00.000Z`
    )
  })
})
