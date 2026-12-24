import { assert, describe, it } from "@effect/vitest"
import { clockText } from "@envoyos/tide-domain/time/Clock"
import { boundsOf, clockTimeOf, Day, dayOf, hasPassed, nextAt, wallTimeOf } from "@envoyos/tide-domain/time/LocalClock"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

describe("Day", () => {
  it.each(["2026-12-14", "2028-02-29", "1970-01-01", "1969-12-29"])("takes %s", (day) => {
    assert.isTrue(Schema.is(Day)(day))
  })

  it.each(["2026-02-29", "2026-02-30", "2026-04-31", "2026-13-01", "2026-00-10", "2026-01-00", "0000-01-01", "26-1-1"])(
    "refuses %s",
    (day) => {
      assert.isFalse(Schema.is(Day)(day))
    }
  )
})

describe("boundsOf", () => {
  it.each([
    ["UTC", "2026-12-07", "2026-12-07T00:00:00.000Z", "2026-12-08T00:00:00.000Z"],
    ["Asia/Kolkata", "2026-12-07", "2026-12-06T18:30:00.000Z", "2026-12-07T18:30:00.000Z"],
    ["Europe/London", "2026-03-29", "2026-03-29T00:00:00.000Z", "2026-03-29T23:00:00.000Z"]
  ])("%s, %s", (timeZone, day, start, end) => {
    const bounds = boundsOf(Day.make(day), timeZone)

    assert.deepStrictEqual([new Date(bounds.start).toISOString(), new Date(bounds.end).toISOString()], [start, end])
  })
})

describe("dayOf", () => {
  it("late evening UTC: the next day in Kolkata", () => {
    assert.strictEqual(dayOf(Date.UTC(2026, 11, 7, 20), "Asia/Kolkata"), "2026-12-08")
  })
})

describe("hasPassed", () => {
  it.each([
    ["before the time", "2026-12-09T07:29:00Z", "UTC", false],
    ["at the time", "2026-12-09T07:30:00Z", "UTC", true],
    ["after the time", "2026-12-09T07:31:00Z", "UTC", true],
    ["on the user's clock, not UTC (02:00 UTC is 07:30 in Kolkata)", "2026-12-09T02:00:00Z", "Asia/Kolkata", true],
    ["on the user's clock, not UTC (01:59 UTC is 07:29 in Kolkata)", "2026-12-09T01:59:00Z", "Asia/Kolkata", false],
    ["an unknown time zone: read as UTC", "2026-12-09T12:00:00Z", "Mars/Olympus", true]
  ])("%s", (_, instant, timeZone, expected) => {
    assert.strictEqual(hasPassed(DateTime.makeUnsafe(instant), timeZone, "07:30"), expected)
  })
})

describe("an unknown time zone", () => {
  it("reads as UTC in every helper", () => {
    const at = DateTime.makeUnsafe("2026-12-09T20:00:00Z")

    assert.deepStrictEqual(
      [
        dayOf(at, "Mars/Olympus"),
        wallTimeOf(at, "Mars/Olympus"),
        boundsOf(Day.make("2026-12-09"), "Mars/Olympus").start,
        DateTime.formatIso(nextAt(at, "Mars/Olympus", "08:00"))
      ],
      ["2026-12-09", "20:00", Date.UTC(2026, 11, 9), "2026-12-10T08:00:00.000Z"]
    )
  })
})

describe("clockText", () => {
  it.each(
    [
      [570, "h23", "09:30"],
      [570, "h12", "9:30 AM"],
      [0, "h12", "12:00 AM"],
      [720, "h12", "12:00 PM"],
      [1290, "h23", "21:30"],
      [1440, "h23", "00:00"],
      [-30, "h23", "23:30"]
    ] as const
  )("%d on %s reads %s", (minutes, clock, expected) => {
    assert.strictEqual(clockText(minutes, clock), expected)
  })

  it("names the hour alone", () => {
    assert.deepStrictEqual(
      [clockText(540, "h23", { hourOnly: true }), clockText(1260, "h12", { hourOnly: true })],
      ["09:00", "9 PM"]
    )
  })
})

describe("clockTimeOf", () => {
  it("reads the owner's zone on the owner's clock", () => {
    const at = DateTime.makeUnsafe("2026-12-09T16:00:00Z")

    assert.deepStrictEqual(
      [clockTimeOf(at, "Asia/Kolkata", "h23"), clockTimeOf(at, "Asia/Kolkata", "h12")],
      ["21:30", "9:30 PM"]
    )
  })
})
