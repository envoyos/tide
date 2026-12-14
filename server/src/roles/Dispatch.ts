import type { Assignment } from "@envoyos/sdk/Jobs"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"

import { maintenance } from "../Application.ts"
import { runTool } from "../modules/mcp/Installed.ts"
import { runCommand, telegramJob } from "../modules/telegram/Bot.ts"
import { tick } from "./Control.ts"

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
 * Turns a defect in `job`'s work into `JobDefect`, so the worker reports the job failed and keeps polling. Interruption
 * passes through: a lost lease or shutdown must still stop the work.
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
        (cause) =>
          Effect.logError("Tide job failed", cause).pipe(
            Effect.annotateLogs({ job }),
            Effect.andThen(Effect.fail(new JobDefect({ job })))
          )
      )
    )

/**
 * Runs one claimed assignment. Every job with side effects declares one attempt, so a failure here is never sent again.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const dispatch = Effect.fn("Tide.dispatch")(
  function*(assignment: typeof Assignment.Type) {
    if (assignment.job === maintenance.name) {
      yield* tick(assignment.deadline - maintenance.timeout)
      return true
    }
    if (assignment.job === telegramJob.name) return yield* runCommand(assignment)
    return yield* runTool(assignment)
  },
  (work, assignment) => containDefects(assignment.job)(work)
)
