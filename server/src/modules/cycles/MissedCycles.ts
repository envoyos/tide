import * as Cron from "effect/Cron"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { Notifications } from "../notifications/Notifications.ts"
import { Cycles } from "./Cycles.ts"
import { LightRefresh } from "./LightRefresh.ts"

/**
 * A missed cycle reported to the owner, checked every 30 minutes for each recipient. Whether or not the alert reaches
 * them, the server runs its light refresh once per missed stretch for users who turned the fallback on.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MissedCyclesCron = measuredCron({
  name: "cycles.missed",
  cron: Cron.parseUnsafe("15,45 * * * *"),
  execute: Effect.gen(function*() {
    const cycles = yield* Cycles
    const refresh = yield* LightRefresh
    const users = yield* (yield* Notifications).recipients
    // One user's failure is logged and never stops the rest.
    yield* Effect.forEach(users, (userId) =>
      cycles.missed(userId).pipe(
        Effect.flatMap((due) => due ? refresh.run(userId) : Effect.void),
        Effect.catchCause((cause) =>
          Effect.logError("An alert failed for a user", { alert: "missedCycle", userId }, cause)
        )
      ), { concurrency: 4, discard: true })
  }),
  skipIfOlderThan: Duration.minutes(15)
})
