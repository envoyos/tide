import { assert, it } from "@effect/vitest"
import { Cron } from "effect"
import { schedules } from "../../../src/roles/Control.ts"

// Independent snapshot of the pre-migration UTC calendar.
const previous = {
  "cycles.missed": "15,45 * * * *",
  "capture.retention": "20 3 * * *",
  "derived.retention": "35 3 * * *",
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
  "http.idempotency": "15 * * * *"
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
    assert.deepStrictEqual(week(current, start), week(expected, start), job.name)
  }
})

// Every instant a calendar fires in the week from `start`: two calendars agree on the week when these lists match.
const week = (cron: Cron.Cron, start: number): ReadonlyArray<string> => {
  const fires: Array<string> = []
  // `sequence` yields the instants after the one given, so it starts a millisecond early to include `start`.
  for (const at of Cron.sequence(cron, start - 1)) {
    if (at.getTime() >= start + 7 * 24 * 60 * 60 * 1000) break
    fires.push(at.toISOString())
  }
  return fires
}
