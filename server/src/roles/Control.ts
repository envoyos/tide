import { lte } from "drizzle-orm"
import { Cause, Clock, Cron, Effect } from "effect"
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
 * Runs `work` and logs any failure or defect under `name` instead of passing it on, so one broken cron never skips the
 * crons after it. Interruption passes through.
 *
 * @internal
 */
export const isolated = <E, R>(name: string, work: Effect.Effect<void, E, R>) =>
  work.pipe(
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterrupts(cause),
      (cause) => Effect.logError("Tide cron failed", cause).pipe(Effect.annotateLogs({ cron: name }))
    )
  )

/**
 * One leased tick per UTC minute. Use the original submission time even when a worker claims it late.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const tick = Effect.fn("Tide.tick")(function*(minute: number) {
  const now = yield* Clock.currentTimeMillis
  yield* isolated("storage.transfers", (yield* Database).delete(transfers).where(lte(transfers.expires, now)))
  if (!(yield* schedulesEnabled)) return
  const instant = Math.floor(minute / 60000) * 60000
  if (instant > now || now - instant > 600000) return
  yield* isolated(
    "windows.resume",
    Effect.gen(function*() {
      const windows = yield* WindowClaims
      for (const userId of yield* (yield* Notifications).recipients) yield* windows.resume(userId)
    })
  )
  for (const entry of crons) {
    if (!Cron.match(entry.cron, new Date(instant))) continue
    // A generator keeps each entry's own services; the generic helper would infer only the first entry's.
    yield* isolated(
      entry.name,
      Effect.gen(function*() {
        yield* entry.execute
      })
    )
  }
})
