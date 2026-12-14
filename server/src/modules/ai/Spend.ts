/**
 * Read Tide's share of the Intelligence ledger. The gateway reserves every provider call.
 * @stability unstable
 * @since 0.0.1
 */
import { ModelsStatus, type SpendRow } from "@envoyos/tide-domain/api/ModelsApi"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { checkSpend, JOBS, ModelJob, type SpendCheck } from "@envoyos/tide-domain/models/Jobs"
import { Context, Effect, Layer } from "effect"

import { Models } from "../../platform/models/Models.ts"
import { UserSettings } from "../settings/UserSettings.ts"

type Availability = Pick<Models["Service"], "drafting" | "classification" | "paused" | "windows">

/**
 * Apply personal job preferences and defer low-priority work near an app-wide limit.
 * Role, provider and other overlapping limits apply at dispatch.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Spend extends Context.Service<Spend, {
  readonly check: (userId: UserId, job: ModelJob, models?: Availability) => Effect.Effect<SpendCheck>
  readonly status: (userId: UserId) => Effect.Effect<ModelsStatus>
  readonly history: (userId: UserId, days: number) => Effect.Effect<ReadonlyArray<SpendRow>>
}>()("@envoyos/tide-server/Spend") {
  static readonly layer = Layer.effect(
    Spend,
    Effect.gen(function*() {
      const settings = yield* UserSettings
      const routing = yield* Models
      const current = routing.current ?? (() => Effect.succeed(routing))

      const read = Effect.fn("Spend.read")(
        function*(userId: UserId, models: Availability) {
          const user = yield* settings.get(userId)
          const empty = { spentMicros: 0, capMicros: null, paused: false }
          const { day, month } = models.windows ?? { day: empty, month: empty }

          const paused = models.paused || day.paused || month.paused
          const on = user.models.on && !paused
          const check = (job: ModelJob) => checkSpend({
            job,
            on: on && !user.models.off.includes(job) &&
              (JOBS[job].role === "small" ? models.classification : models.drafting),
            day: { spent: day.spentMicros, cap: day.capMicros ?? Infinity },
            month: { spent: month.spentMicros, cap: month.capMicros ?? Infinity }
          })

          return { day, month, check, on, paused, off: user.models.off }
        }
      )

      const check = Effect.fn("Spend.check")(function*(userId: UserId, job: ModelJob, models?: Availability) {
        return (yield* read(userId, models ?? (yield* current(userId)))).check(job)
      })

      const status = Effect.fn("Spend.status")(function*(userId: UserId) {
        const models = yield* current(userId)
        const { day, month, check, on, paused, off } = yield* read(userId, models)

        return new ModelsStatus({
          on: models.on && on,
          drafting: models.drafting,
          classification: models.classification,
          paused,
          draftModel: models.draftModel,
          smallModel: models.smallModel,
          day,
          month,
          jobs: ModelJob.literals.map((job) => ({
            job,
            on: !off.includes(job),
            check: check(job)
          }))
        })
      })

      return Spend.of({ check, status, history: routing.history ?? (() => Effect.succeed([])) })
    })
  )
}
