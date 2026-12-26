import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import type { Assignment } from "@envoyos/sdk/Jobs"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"

import { UserId } from "@envoyos/tide-domain/Ids"
import { fromUUID } from "typeid-js"

import { runTool } from "../modules/mcp/Installed.ts"
import { runCommand, telegramJob } from "../modules/telegram/Bot.ts"
import { Models } from "../platform/models/Models.ts"
import { outageOf } from "../platform/Outage.ts"
import { scheduled } from "./Control.ts"
import { work } from "./Workers.ts"

/**
 * A job handler died. Its side effects are unknown, so the host retries it only within the job's declared `attempts`.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class JobDefect extends Schema.TaggedError<JobDefect>("@envoyos/tide-server/Dispatch/JobDefect")("JobDefect", {
  job: Schema.String
}) {}

/**
 * Turns a defect in `job`'s work into `JobDefect`, so the worker reports the job failed and keeps polling. The log says
 * whether an outage stopped it or a bug did. Interruption passes through: a lost lease or shutdown must still stop the
 * work.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const containDefects =
  (job: string) => <A, E, R>(work: Effect.Effect<A, E, R>): Effect.Effect<A, E | JobDefect, R> =>
    work.pipe(
      Effect.catchCauseIf(
        (cause) => Cause.hasDies(cause) && !Cause.hasInterrupts(cause),
        (cause) => {
          const dependency = outageOf(Cause.squash(cause))
          const log = dependency === undefined
            ? Effect.logError("Tide job hit a bug", cause)
            : Effect.logWarning("Tide job stopped by an outage", cause).pipe(Effect.annotateLogs({ dependency }))

          return log.pipe(Effect.annotateLogs({ job }), Effect.andThen(Effect.fail(new JobDefect({ job }))))
        }
      )
    )

/**
 * Runs one claimed assignment. Only jobs with safe replay semantics opt into retries.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const dispatch = Effect.fn("Tide.dispatch")(
  function*(assignment: typeof Assignment.Type) {
    const session = yield* InstalledSession
    if (session.grant || session.actor.kind !== "owner" || session.actor.id !== assignment.owner) {
      return yield* new AccessDenied()
    }
    // The lease is the installed owner's: every job, schedules included, works for that owner alone.
    const owner = UserId.make(fromUUID(assignment.owner, "user"))
    const run = Effect.gen(function*() {
      if (yield* scheduled(owner, assignment)) return true
      if (yield* work(assignment.owner, assignment.job, assignment.input)) return true
      if (assignment.job === telegramJob.name) return yield* runCommand(assignment)
      return yield* runTool(assignment)
    })
    return yield* Models.pin(yield* Models, owner, run)
  },
  (work, assignment) => containDefects(assignment.job)(work)
)
