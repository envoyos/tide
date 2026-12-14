import { InstalledSession } from "@envoyos/runtime/Installed"
import { observe } from "@envoyos/runtime/Telemetry"
import { Context, Option } from "effect"
import * as Cause from "effect/Cause"
import type * as ClusterCron from "effect/cluster/ClusterCron"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import { fromString, toUUID } from "typeid-js"

/** @internal */
export class Background
  extends Context.Service<Background, (id: string) => InstalledSession["Service"]>()("Tide.Background")
{}

/**
 * Bind the schedule and its implementation in one declaration.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const measuredCron = <E, R>(options: Parameters<typeof ClusterCron.make<E, R>>[0]) => ({
  name: options.name,
  cron: options.cron,
  execute: options.execute.pipe(Effect.withSpan("Schedules." + options.name))
})

/**
 * A workflow's body with each run of it logged: `done`, `failed`, or `suspended` when it stops to wait (a durable
 * sleep) and resumes later as another run.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const measuredWorkflow =
  (workflow: string) => <A, E, R>(body: Effect.Effect<A, E, R>, payload: { readonly userId: string }) =>
    Effect.gen(function*() {
      const background = yield* Effect.serviceOption(Background)
      const work = body.pipe(Effect.withSpan("Workflow." + workflow), observe("workflow.execute"))
      const run = Option.isSome(background)
        ? Effect.provideService(work, InstalledSession, background.value(toUUID(fromString(payload.userId, "user"))))
        : work
      const [took, exit] = yield* Effect.timed(Effect.exit(run))
      const outcome = Exit.isSuccess(exit) ? "done" : Cause.hasInterruptsOnly(exit.cause) ? "suspended" : "failed"
      yield* Effect.logDebug("Workflow ran", { workflow, outcome, seconds: Duration.toSeconds(took) })
      return yield* exit
    })
