import { assert, describe, it } from "@effect/vitest"

import {
  clockValue,
  makeFormat,
  mediaTime,
  numbers,
  parseClockValue,
  timeLeft,
  waitingWords,
  zoneName
} from "../../src/format.ts"

const NOW = new Date(2026, 11, 10, 12, 0, 0)
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const before = (ms: number) => new Date(NOW.getTime() - ms)
const after = (ms: number) => new Date(NOW.getTime() + ms)

// 2026-12-09 16:00 UTC is 21:30 in Kolkata.
const EVENING = Date.parse("2026-12-09T16:00:00Z")
const kolkata = (hourCycle: "h23" | "h12") => makeFormat({ locale: "en-US", timeZone: "Asia/Kolkata", hourCycle })

describe("makeFormat", () => {
  it("writes times on the owner's clock", () => {
    const [h23, h12] = [kolkata("h23"), kolkata("h12")]

    assert.deepStrictEqual(
      [h23.time(EVENING), h12.time(EVENING), h23.clock(570), h12.clock(570), h12.clock(1260, { hourOnly: true })],
      ["21:30", "9:30 PM", "09:30", "9:30 AM", "9 PM"]
    )
  })

  it("writes a date and time in the owner's zone, with the year only when it isn't this one", () => {
    const h12 = kolkata("h12")
    const lastYear = Date.parse("2020-03-01T12:00:00Z")

    assert.deepStrictEqual(
      [
        h12.dateTime(EVENING, { year: "always" }),
        h12.date(lastYear),
        h12.date(EVENING, { weekday: true, width: "long", year: "always" })
      ],
      ["Dec 9, 2026, 9:30 PM", "Mar 1, 2020", "Wednesday, December 9, 2026"]
    )
  })

  it("reads the day in the owner's zone, not the device's", () => {
    // 20:00 UTC is already the next day in Kolkata.
    const late = Date.parse("2026-12-09T20:00:00Z")

    assert.deepStrictEqual([kolkata("h23").dayKey(late), kolkata("h23").minuteOfDay(late)], ["2026-12-10", 90])
  })

  it("falls back to the device's zone for one it doesn't know", () => {
    const format = makeFormat({ timeZone: "Not/AZone", hourCycle: "h23" })

    assert.strictEqual(format.time(EVENING), makeFormat({ hourCycle: "h23" }).time(EVENING))
  })

  it("writes a placeholder for an invalid instant or number", () => {
    const format = kolkata("h23")

    assert.deepStrictEqual(
      [format.time(Number.NaN), format.date(new Date("x")), format.number(Infinity)],
      ["—", "—", "—"]
    )
  })

  it.each([
    ["now", 20_000, "now"],
    ["minutes", -5 * MINUTE, "in 5 minutes"],
    ["hours", 3 * HOUR, "3 hours ago"],
    ["days", 2 * DAY, "2 days ago"]
  ])("ago: %s", (_, back, expected) => {
    assert.strictEqual(kolkata("h23").ago(EVENING - back, EVENING), expected)
  })
})

describe("numbers", () => {
  it.each([
    [numbers.number(1234.5), "1,234.5"],
    [numbers.number(4, { signed: true }), "+4"],
    [numbers.number(1.5, { fractionDigits: 1, minimumFractionDigits: 1 }), "1.5"],
    [numbers.percent(0.4231), "42.3%"],
    [numbers.percent(-0.05, { signed: true }), "-5%"],
    [numbers.compact(4_800), "4.8K"],
    [numbers.bytes(512), "512 B"],
    [numbers.bytes(1536), "1.5 KB"],
    [numbers.bytes(1024 * 1024 - 20), "1 MB"]
  ])("%s", (written, expected) => {
    assert.strictEqual(written, expected)
  })
})

describe("zoneName", () => {
  it.each([
    ["Europe/London", "London, Europe"],
    ["Asia/Calcutta", "Kolkata, Asia"],
    ["America/Argentina/Buenos_Aires", "Buenos Aires, America, Argentina"],
    ["UTC", "UTC"]
  ])("%s reads %s", (zone, expected) => {
    assert.strictEqual(zoneName(zone), expected)
  })
})

describe("clockValue", () => {
  it.each([[570, "09:30"], [1440, "00:00"], [Number.NaN, ""]])("%d is %j", (minutes, expected) => {
    assert.strictEqual(clockValue(minutes), expected)
  })

  it.each([["09:30", 570], ["23:59:30", 1439], ["24:00", undefined], ["9:30", undefined]])("%j reads %j", (
    value,
    expected
  ) => {
    assert.strictEqual(parseClockValue(value), expected)
  })
})

describe("waitingWords", () => {
  it.each([
    ["a moment", 3 * SECOND, "Waiting"],
    ["minutes", 12 * MINUTE, "Waiting 12m"],
    ["hours", 5 * HOUR, "Waiting 5h"],
    ["days", 2 * DAY + HOUR, "Waiting 2d"]
  ])("%s", (_, waited, expected) => {
    assert.strictEqual(waitingWords(before(waited), NOW), expected)
  })
})

describe("age", () => {
  it.each([
    ["3 seconds ago reads now", before(3 * SECOND), "now"],
    ["a time ahead of the clock reads now", after(MINUTE), "now"],
    ["42 seconds", before(42 * SECOND), "42s"],
    ["5 minutes", before(5 * MINUTE), "5m"],
    ["59 minutes", before(59 * MINUTE + 59 * SECOND), "59m"],
    ["3 hours", before(3 * HOUR), "3h"],
    ["a day ago reads the date", before(DAY), "Dec 9"],
    ["another year adds the year", new Date(2025, 11, 4, 9, 0), "Dec 4, 2025"]
  ])("%s", (_, at, expected) => {
    assert.strictEqual(makeFormat({ locale: "en-US", hourCycle: "h23" }).age(at, NOW), expected)
  })
})

describe("timeLeft", () => {
  it.each([
    ["days and hours", after(2 * DAY + 4 * HOUR + 30 * MINUTE), "2d 4h"],
    ["whole days", after(3 * DAY + 20 * MINUTE), "3d"],
    ["hours and minutes", after(3 * HOUR + 12 * MINUTE), "3h 12m"],
    ["minutes", after(12 * MINUTE + 30 * SECOND), "12m"],
    ["seconds", after(45 * SECOND), "45s"]
  ])("%s", (_, end, expected) => {
    assert.strictEqual(timeLeft(NOW, end), expected)
  })

  it("is null at the end", () => {
    assert.isNull(timeLeft(NOW, NOW))
  })

  it("is null after the end", () => {
    assert.isNull(timeLeft(NOW, before(MINUTE)))
  })
})

describe("mediaTime", () => {
  it.each([
    ["seconds", 5, "0:05"],
    ["minutes", 760.9, "12:40"],
    ["hours", 3723, "1:02:03"],
    ["negative is zero", -4, "0:00"],
    ["an unknown length is zero", Number.NaN, "0:00"]
  ])("%s", (_, seconds, expected) => {
    assert.strictEqual(mediaTime(seconds), expected)
  })
})
