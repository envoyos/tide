import { assert, describe, it } from "@effect/vitest"
import {
  rebuildWords,
  reportWords,
  restoreWords,
  retentionShortens,
  retentionWords
} from "../../../../../src/features/settings/model/captures.ts"

describe("retentionWords", () => {
  it.each(
    [
      [null, "Forever"],
      [90, "90 days"],
      [365, "A year"],
      [45, "45 days"]
    ] as const
  )("%s: %s", (days, expected) => {
    assert.strictEqual(retentionWords(days), expected)
  })
})

describe("retentionShortens", () => {
  it.each(
    [
      [null, 30, true],
      [365, 90, true],
      [30, 90, false],
      [90, null, false],
      [90, 90, false]
    ] as const
  )("%s to %s: %s", (from, to, expected) => {
    assert.strictEqual(retentionShortens(from, to), expected)
  })
})

describe("rebuildWords", () => {
  it("a rebuild part way, with failures", () => {
    assert.strictEqual(
      rebuildWords({ dryRun: false, done: 120, total: 300, failed: 2, status: "running" }),
      "120 of 300 captures read, 2 failed."
    )
  })

  it("a dry run of one capture", () => {
    assert.strictEqual(
      rebuildWords({ dryRun: true, done: 1, total: 1, failed: 0, status: "done" }),
      "1 of 1 capture tried."
    )
  })
})

describe("reportWords", () => {
  it("rows added and changed, and the failures it fixes", () => {
    assert.strictEqual(
      reportWords({
        sampled: 20,
        failuresBefore: 643,
        failuresAfter: 0,
        tables: {
          posts: { added: 120, changed: 4 },
          people: { added: 30, changed: 0 },
          views: { added: 0, changed: 0 }
        }
      }),
      "Would add 120 posts, 30 people and change 4 posts. Failures: 643 now, 0 after."
    )
  })

  it("nothing to change", () => {
    assert.strictEqual(
      reportWords({ sampled: 3, failuresBefore: 0, failuresAfter: 0, tables: { posts: { added: 0, changed: 0 } } }),
      "Would change nothing. Failures: 0 now, 0 after."
    )
  })
})

describe("restoreWords", () => {
  it.each(
    [
      [{ objects: 0, present: 0, restored: 0, copied: 0, broken: 0 }, "Found 0 stored batches."],
      [
        { objects: 300, present: 180, restored: 119, copied: 0, broken: 1 },
        "Found 300 stored batches: restored 119, 180 were already here, 1 couldn't be read."
      ]
    ] as const
  )("%j: %s", (report, expected) => {
    assert.strictEqual(restoreWords(report), expected)
  })
})
