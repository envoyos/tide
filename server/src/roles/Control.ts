import { lte } from "drizzle-orm"
import { Clock, Cron, Effect } from "effect"
import { BriefCron, CaptureNudgeCron, ProposalsCron, ResultsAlertsCron, XChangedCron } from "../modules/alerts/Crons.ts"
import { BriefTextCron } from "../modules/brief/MorningBriefText.ts"
import { CapturesRetentionCron, ResumeCaptures } from "../modules/capture/RetentionCron.ts"
import { MissedCyclesCron } from "../modules/cycles/MissedCycles.ts"
import { HealthDailyCron } from "../modules/health/HealthExplain.ts"
import { MemoryExpiryCron } from "../modules/memory/Crons.ts"
import { PeopleStatsCron } from "../modules/people/Crons.ts"
import { PersonSummariesCron } from "../modules/people/PersonSummaries.ts"
import { FeedbackReasonsCron, SuggestionMediaCleanupCron, SuggestionsExpiryCron } from "../modules/suggestions/Crons.ts"
import { TaggerCron } from "../modules/tags/Tagger.ts"
import { ActionsSweepCron } from "../modules/telegram/TelegramActions.ts"
import { Database } from "../platform/db/Database.ts"
import { IdempotencySweep } from "../platform/http/Idempotency.ts"
import { transfers } from "../platform/storage/tables.ts"
import { schedulesEnabled } from "./Schedules.ts"

const crons = [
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

/**
 * One leased tick per UTC minute. Use the original submission time even when a worker claims it late.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const tick = Effect.fn("Tide.tick")(function*(minute: number) {
  const now = yield* Clock.currentTimeMillis
  yield* (yield* Database).delete(transfers).where(lte(transfers.expires, now))
  if (!(yield* schedulesEnabled)) return
  const instant = Math.floor(minute / 60000) * 60000
  if (instant > now || now - instant > 600000) return
  for (const entry of crons) {
    if (Cron.match(entry.cron, new Date(instant))) yield* entry.execute
  }
})
