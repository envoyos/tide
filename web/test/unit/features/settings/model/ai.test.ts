import { assert, describe, it } from "@effect/vitest"
import {
  askRestriction,
  dollars,
  draftingRestriction,
  jobGroups
} from "../../../../../src/features/settings/model/ai.ts"

describe("jobGroups", () => {
  it("words a paused job with when it resumes", () => {
    const groups = jobGroups({
      jobs: [
        { job: "tagger", on: true, check: { _tag: "Deferred", until: "tomorrow" } },
        { job: "personSummary", on: true, check: { _tag: "Deferred", until: "nextMonth" } }
      ]
    })
    assert.deepStrictEqual(groups.flatMap((group) => group.jobs.map((job) => job.words)), [
      "Paused until midnight UTC",
      "Paused until next month"
    ])
  })

  it("groups jobs by tier in order, with each job's own switch", () => {
    const groups = jobGroups({
      jobs: [
        { job: "tagger", on: true, check: { _tag: "Ok" } },
        { job: "feedbackReasons", on: true, check: { _tag: "Ok" } },
        { job: "windowTriage", on: true, check: { _tag: "Ok" } },
        { job: "ask", on: false, check: { _tag: "Off" } }
      ]
    })
    assert.deepStrictEqual(
      groups.map((group) => ({
        title: group.title,
        jobs: group.jobs.map((job) => ({ job: job.job, on: job.on, words: job.words }))
      })),
      [
        { title: "For you", jobs: [{ job: "ask", on: false, words: "Off" }] },
        {
          title: "Between cycles",
          jobs: [
            { job: "feedbackReasons", on: true, words: "On" },
            { job: "windowTriage", on: true, words: "On" }
          ]
        },
        { title: "In the background", jobs: [{ job: "tagger", on: true, words: "On" }] }
      ]
    )
  })
})

describe("dollars", () => {
  it.each([
    ["nothing", 0, "$0"],
    ["a sliver", 4_000, "under 1¢"],
    ["cents under a dollar", 420_000, "42¢"],
    ["dollars and cents", 1_234_567, "$1.23"]
  ])("shows micro-dollars as cents under a dollar: %s", (_, micros, expected) => {
    assert.strictEqual(dollars(micros), expected)
  })
})

describe("Ask availability", () => {
  const ready = {
    drafting: true,
    classification: true,
    paused: false,
    on: true,
    day: { spentMicros: 0, capMicros: 8_000_000, paused: false },
    month: { spentMicros: 0, capMicros: 100_000_000, paused: false },
    jobs: [{ job: "ask", on: true, check: { _tag: "Ok" } }]
  } as const

  it("keeps drafting available without classification and distinguishes missing access from a personal switch", () => {
    assert.isNull(askRestriction({ ...ready, classification: false }))
    assert.equal(askRestriction({ ...ready, drafting: false })?.action, "Assign drafting")
    assert.equal(askRestriction({ ...ready, on: false })?.action, "AI settings")
  })

  it("shows the limiting budget and the UTC reset the gateway selected", () => {
    const restriction = askRestriction({
      ...ready,
      jobs: [{ job: "ask", on: true, check: { _tag: "Stopped", until: "nextMonth" } }]
    })
    assert.include(restriction?.message ?? "", "$100")
    assert.include(restriction?.message ?? "", "first day of next month at 00:00 UTC")
  })
})

describe("drafting availability", () => {
  const ready = {
    drafting: true,
    classification: true,
    paused: false,
    jobs: [{ job: "windowDraft", on: true, check: { _tag: "Ok" } }]
  } as const

  it("says nothing when the owner switched drafting off themselves", () => {
    assert.isNull(draftingRestriction(ready))
    assert.isNull(draftingRestriction({ ...ready, jobs: [{ job: "windowDraft", on: false, check: { _tag: "Off" } }] }))
  })

  it("says when the month's budget resets", () => {
    const words = draftingRestriction({
      ...ready,
      jobs: [{ job: "windowDraft", on: true, check: { _tag: "Deferred", until: "nextMonth" } }]
    })
    assert.include(words ?? "", "next month")
  })
})
