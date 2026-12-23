import { assert, describe, it } from "@effect/vitest"
import { fitsInBatch, isWanted, recordBytes, retryDelay } from "../../../src/background/Batches.ts"
import { DEFAULT_SETTINGS } from "../../../src/shared/Settings.ts"
import { fixtureResponse } from "../../fixtures/Responses.ts"

describe("isWanted", () => {
  const home = { kind: "response", operation: "HomeTimeline", method: "GET", status: 200, body: "{}" } as const
  const analytics = { ...home, operation: "contentPageQuery" }
  const nav = { kind: "nav", url: "https://x.com/home", how: "load" } as const

  it("a feed, by default: kept", () => {
    assert.isTrue(isWanted(home, DEFAULT_SETTINGS))
  })

  it("anything while paused: not kept", () => {
    assert.isFalse(isWanted(home, { ...DEFAULT_SETTINGS, paused: true }))
  })

  it("a page opened, with the interface off: not kept", () => {
    assert.isFalse(isWanted(nav, { ...DEFAULT_SETTINGS, captureInterface: false }))
  })

  it("an analytics page, with analytics off: not kept", () => {
    assert.isFalse(isWanted(analytics, { ...DEFAULT_SETTINGS, captureAnalytics: false }))
  })

  it("a feed, with analytics and the interface off: kept", () => {
    assert.isTrue(isWanted(home, { ...DEFAULT_SETTINGS, captureAnalytics: false, captureInterface: false }))
  })
})

describe("fitsInBatch", () => {
  const limits = { records: 3, bytes: 100 }

  it.each(
    [
      ["within both limits", { records: 2, bytes: 50 }, 50, true],
      ["at the record limit", { records: 3, bytes: 10 }, 1, false],
      ["past the byte limit", { records: 2, bytes: 80 }, 21, false],
      ["as the first, larger than the byte limit", { records: 0, bytes: 0 }, 500, true]
    ] as const
  )("a record %s: %s", (_, batch, size, fits) => {
    assert.strictEqual(fitsInBatch(batch, size, limits), fits)
  })
})

describe("recordBytes", () => {
  it("a response whose body needs no escapes: its length as JSON", () => {
    const record = { ...fixtureResponse("HomeTimeline"), body: "[1,2,3]" }
    assert.strictEqual(recordBytes(record), JSON.stringify(record).length)
  })
})

describe("retryDelay", () => {
  it.each([
    [1, 0, 15_000],
    [1, 0.999_999, 30_000],
    [2, 0, 30_000],
    [3, 0, 60_000],
    [7, 0, 900_000],
    [8, 0, 900_000],
    [20, 0.5, 1_350_000]
  ])("after %i failures, random %d: %i ms", (failures, random, delay) => {
    assert.strictEqual(retryDelay(failures, random), delay)
  })
})
