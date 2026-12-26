import { assert, describe, it } from "@effect/vitest"

import { axisTicks } from "../../../src/lib/chart-math.ts"

const labels = (low: number, high: number, count: number, integers = false) => {
  const ticks = axisTicks(low, high, count, integers)
  return ticks.values.map(ticks.format)
}

describe("axisTicks", () => {
  it.each([
    ["followers in the thousands, a narrow range", 4751.6, 4828.4, 3, true, ["4,760", "4,780", "4,800", "4,820"]],
    ["a range of 2", 99.72, 102.28, 3, true, ["100", "101", "102"]],
    ["a range of 1 in whole counts never halves a follower", 99.86, 101.14, 3, true, ["100", "101"]],
    ["a flat series at zero, padded to 0–1", 0, 1, 3, true, ["0", "1"]],
    ["fractions when the values have them", 0, 1, 4, false, ["0", "0.2", "0.4", "0.6", "0.8", "1"]],
    ["large counts stay compact", 0, 1_240_000, 4, true, ["0", "200K", "400K", "600K", "800K", "1M", "1.2M"]],
    ["millions in a narrow range", 1_231_000, 1_262_000, 3, true, ["1.24M", "1.25M", "1.26M"]],
    ["tens of thousands in a narrow range fall back to full numbers", 12_340, 12_352, 3, true, [
      "12,340",
      "12,345",
      "12,350"
    ]],
    ["below zero", -12, 12, 4, true, ["-10", "-5", "0", "5", "10"]]
  ])("%s", (_, low, high, count, integers, expected) => {
    assert.deepStrictEqual(labels(low, high, count, integers), expected)
  })

  it("labels every tick once, whatever the range", () => {
    for (const base of [0, 7, 480, 4_760, 52_000, 1_234_000]) {
      for (const span of [1, 2, 3, 7, 13, 64, 900, 12_000]) {
        const shown = labels(base, base + span, 3, true)
        assert.strictEqual(new Set(shown).size, shown.length, `${base} to ${base + span}: ${shown.join(" ")}`)
      }
    }
  })

  it("gives one tick for an empty range rather than none", () => {
    assert.deepStrictEqual(labels(500, 500, 3, true), ["500"])
  })
})
