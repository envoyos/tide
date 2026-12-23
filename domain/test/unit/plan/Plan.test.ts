import { assert, describe, it } from "@effect/vitest"
import { SuggestionId } from "@envoyos/tide-domain/Ids"
import { weekFrom, weekOf } from "@envoyos/tide-domain/plan/Plan"
import { Day } from "@envoyos/tide-domain/time/LocalClock"

const UTC = { timeZone: "UTC", quietHours: null }
const DAY = 86_400_000
const MON = Date.UTC(2026, 11, 7)
const DAYS = [
  { day: Day.make("2026-12-07"), start: MON, end: MON + DAY },
  { day: Day.make("2026-12-08"), start: MON + DAY, end: MON + 2 * DAY }
]
const POST = {
  suggestionId: SuggestionId.make("suggestion_01m9d3xr80f8dr5gymwqvafe69"),
  kind: "post" as const,
  text: "A post",
  posted: false,
  original: true
}

describe("weekOf", () => {
  it("a post on Monday: Monday planned, Tuesday a gap", () => {
    const week = weekOf(DAYS, [{ ...POST, at: MON + 9 * 3_600_000 }], UTC)

    assert.deepStrictEqual(week.map((day) => [day.day, day.posts.length, day.gap]), [
      ["2026-12-07", 1, false],
      ["2026-12-08", 0, true]
    ])
  })

  it("two posts half an hour apart: each warned it is too close", () => {
    const week = weekOf(DAYS, [
      { ...POST, at: MON + 9 * 3_600_000 },
      { ...POST, suggestionId: SuggestionId.make("suggestion_01m9d3xr80f8dr5gymwqvafe70"), at: MON + 9.5 * 3_600_000 }
    ], UTC)

    assert.deepStrictEqual(week[0]!.posts.map((post) => post.warnings.map((warning) => warning.rule)), [
      ["tooClose"],
      ["tooClose"]
    ])
  })

  it("a reply alone on a day: still a gap, replies aren't posts of the account's own", () => {
    const week = weekOf(DAYS, [{ ...POST, kind: "reply", original: false, at: MON + 3_600_000 }], UTC)

    assert.isTrue(week[0]!.gap)
  })

  it("a post already made: no warnings", () => {
    const week = weekOf(DAYS, [
      { ...POST, posted: true, at: MON + 9 * 3_600_000 },
      { ...POST, suggestionId: SuggestionId.make("suggestion_01m9d3xr80f8dr5gymwqvafe70"), at: MON + 9.5 * 3_600_000 }
    ], UTC)

    assert.deepStrictEqual(week[0]!.posts.map((post) => post.warnings.length), [0, 1])
  })
})

describe("weekFrom", () => {
  it("a Thursday: the week from its Monday, seven days", () => {
    assert.deepStrictEqual(weekFrom(Day.make("2026-12-10"), "UTC").map((day) => day.day), [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13"
    ])
  })

  it("a Sunday: the Monday before", () => {
    assert.strictEqual(weekFrom(Day.make("2026-12-13"), "Asia/Kolkata")[0]?.day, "2026-12-07")
  })
})
