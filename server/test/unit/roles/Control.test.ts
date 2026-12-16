import { assert, it } from "@effect/vitest"
import { Cron } from "effect"
import { schedules } from "../../../src/roles/Control.ts"

// Independent snapshot of the pre-migration UTC calendar, including the two non-cron sweeps.
const previous = {
  "cycles.missed": "15,45 * * * *",
  "capture.retention": "20 3 * * *",
  "capture.resume": "*/2 * * * *",
  "memory.expire": "50 * * * *",
  "health.daily": "25 * * * *",
  "tags.nightly": "30 2 * * *",
  "alerts.brief": "*/15 * * * *",
  "telegram.proposals": "*/15 * * * *",
  "alerts.results": "20 * * * *",
  "alerts.capturenudge": "10,40 * * * *",
  "alerts.xchanged": "7,22,37,52 * * * *",
  "telegram.actionssweep": "45 4 * * *",
  "people.stats": "40 * * * *",
  "people.summaries": "0 3 * * 0",
  "brief.text": "*/15 * * * *",
  "suggestions.expire": "*/15 * * * *",
  "suggestions.media.cleanup": "40 * * * *",
  "suggestions.feedback": "*/10 * * * *",
  "http.idempotency": "15 * * * *",
  "storage.transfers": "* * * * *",
  "windows.resume": "* * * * *"
} as const

it("preserves a full week of maintenance instants and refuses overlapping runs", () => {
  assert.deepStrictEqual(schedules.map((job) => job.name).sort(), Object.keys(previous).sort())
  const start = Date.UTC(2026, 11, 14)
  for (const job of schedules) {
    const rule = job.recurring!.rule
    if (rule.kind !== "cron") return assert.fail("Expected a UTC calendar")
    assert.strictEqual(rule.timezone, "UTC")
    assert.strictEqual(job.concurrency, 1)
    assert.strictEqual(job.attempts, 1)
    const expected = Cron.parseUnsafe(previous[job.name as keyof typeof previous], "UTC")
    const current = Cron.parseUnsafe(rule.expression, rule.timezone)
    for (let i = 0; i < 10080; i++) {
      const at = new Date(start + i * 60000)
      if (Cron.match(expected, at) !== Cron.match(current, at)) {
        assert.fail(job.name + " differs at " + at.toISOString())
      }
    }
  }
})
