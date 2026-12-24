import { assert, describe, it } from "@effect/vitest"
import { zoneOffset } from "../../../../../src/features/settings/model/timeZones.ts"

describe("zoneOffset", () => {
  it.each([
    ["half an hour past", "Asia/Kolkata", "GMT+5:30"],
    ["summer time in London", "Europe/London", "GMT+1"],
    ["no offset", "UTC", "GMT"]
  ])("%s", (_, zone, expected) => {
    assert.strictEqual(zoneOffset(zone, new Date(Date.UTC(2026, 6, 1, 12, 0))), expected)
  })
})
