import { type Assignment, make } from "@envoyos/sdk/Jobs"
import { lte } from "drizzle-orm"
import { Clock, Duration, Effect, Schema } from "effect"
import { BriefCron, CaptureNudgeCron, ProposalsCron, ResultsAlertsCron, XChangedCron } from "../modules/alerts/Crons.ts"
import { BriefTextCron } from "../modules/brief/MorningBriefText.ts"
import { CapturesRetentionCron, ResumeCaptures } from "../modules/capture/RetentionCron.ts"
import { MissedCyclesCron } from "../modules/cycles/MissedCycles.ts"
import { HealthDailyCron } from "../modules/health/HealthExplain.ts"
import { MemoryExpiryCron } from "../modules/memory/Crons.ts"
import { Notifications } from "../modules/notifications/Notifications.ts"
import { PeopleStatsCron } from "../modules/people/Crons.ts"
import { PersonSummariesCron } from "../modules/people/PersonSummaries.ts"
import { FeedbackReasonsCron, SuggestionMediaCleanupCron, SuggestionsExpiryCron } from "../modules/suggestions/Crons.ts"
import { TaggerCron } from "../modules/tags/Tagger.ts"
import { ActionsSweepCron } from "../modules/telegram/TelegramActions.ts"
import { WindowClaims } from "../modules/windows/WindowClaims.ts"
import { Database } from "../platform/db/Database.ts"
import { measuredCron } from "../platform/engine/Measured.ts"
import { IdempotencySweep } from "../platform/http/Idempotency.ts"
import { transfers } from "../platform/storage/tables.ts"
import { optional, storage } from "./Intents.ts"

const crons = [
  measuredCron({
    name: "storage.transfers",
    cron: "* * * * *",
    skipIfOlderThan: Duration.minutes(10),
    execute: Effect.gen(function*() {
      const now = yield* Clock.currentTimeMillis
      yield* (yield* Database).delete(transfers).where(lte(transfers.expires, now))
    })
  }),
  measuredCron({
    name: "windows.resume",
    cron: "* * * * *",
    skipIfOlderThan: Duration.minutes(10),
    execute: Effect.gen(function*() {
      const windows = yield* WindowClaims
      for (const user of yield* (yield* Notifications).recipients) yield* windows.resume(user)
    })
  }),
  ActionsSweepCron,
  IdempotencySweep,
  CapturesRetentionCron,
  ResumeCaptures,
  SuggestionsExpiryCron,
  SuggestionMediaCleanupCron,
  MemoryExpiryCron,
  BriefCron,
  ProposalsCron,
  ResultsAlertsCron,
  CaptureNudgeCron,
  XChangedCron,
  MissedCyclesCron,
  FeedbackReasonsCron,
  TaggerCron,
  PersonSummariesCron,
  BriefTextCron,
  PeopleStatsCron,
  HealthDailyCron
] as const

/** @internal */
export const schedules = crons.map(({ name, cron, expiry }) => make({
  name,
  version: 1,
  concurrency: 1,
  timeout: 600000,
  attempts: 1,
  input: Schema.Struct({ scheduled: Schema.optionalKey(Schema.Boolean) }),
  output: Schema.Boolean,
  recurring: {
    rule: { kind: "cron", expression: cron, timezone: "UTC" },
    misfire: "catch_up_once",
    expiresAfterMs: expiry
  },
  capabilities: ["capture.retention", "suggestions.media.cleanup"].includes(name) ? storage : [],
  optionalCapabilities: [
      "storage.transfers",
      "http.idempotency",
      "telegram.actionssweep",
      "capture.retention",
      "capture.resume",
      "suggestions.media.cleanup",
      "memory.expire",
      "windows.resume",
      "people.stats"
    ].includes(name)
    ? []
    : optional
}))

/** @internal */
export const scheduled = Effect.fnUntraced(function*(assignment: typeof Assignment.Type) {
  const task = crons.find((entry) => entry.name === assignment.job)
  if (!task) return false
  const instant = assignment.schedule?.scheduledAt
  const now = yield* Clock.currentTimeMillis
  if (instant != null && instant <= now && now - instant <= task.expiry) yield* task.execute
  return true
})
