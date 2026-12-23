import { type Assignment, make } from "@envoyos/sdk/Jobs"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { Clock, Effect, Schema } from "effect"
import { BriefCron, CaptureNudgeCron, ProposalsCron, ResultsAlertsCron, XChangedCron } from "../modules/alerts/Crons.ts"
import { BriefTextCron } from "../modules/brief/MorningBriefText.ts"
import { DerivedRetentionCron } from "../modules/capture/DerivedRetention.ts"
import { CapturesRetentionCron } from "../modules/capture/RetentionCron.ts"
import { MissedCyclesCron } from "../modules/cycles/MissedCycles.ts"
import { HealthDailyCron } from "../modules/health/HealthExplain.ts"
import { MemoryExpiryCron } from "../modules/memory/Crons.ts"
import { PeopleStatsCron } from "../modules/people/Crons.ts"
import { PersonSummariesCron } from "../modules/people/PersonSummaries.ts"
import { FeedbackReasonsCron, SuggestionMediaCleanupCron, SuggestionsExpiryCron } from "../modules/suggestions/Crons.ts"
import { TaggerCron } from "../modules/tags/Tagger.ts"
import { ActionsSweepCron } from "../modules/telegram/TelegramActions.ts"
import { IdempotencySweep } from "../platform/http/Idempotency.ts"
import { optional, storage } from "./Intents.ts"

const crons = [
  ActionsSweepCron,
  IdempotencySweep,
  CapturesRetentionCron,
  DerivedRetentionCron,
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
      "http.idempotency",
      "telegram.actionssweep",
      "capture.retention",
      "derived.retention",
      "suggestions.media.cleanup",
      "memory.expire",
      "people.stats"
    ].includes(name)
    ? []
    : optional
}))

/** @internal Runs the due schedule for `owner`, the installed owner whose lease the assignment holds. */
export const scheduled = Effect.fnUntraced(
  function*(owner: UserId, assignment: Pick<typeof Assignment.Type, "job" | "schedule">) {
    const task = crons.find((entry) => entry.name === assignment.job)
    if (!task) return false
    const instant = assignment.schedule?.scheduledAt
    const now = yield* Clock.currentTimeMillis
    if (instant != null && instant <= now && now - instant <= task.expiry) yield* task.execute(owner)
    return true
  }
)
