import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { measuredCron } from "../../platform/engine/Measured.ts"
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
  cron: "15,45 * * * *",
  execute: Effect.fnUntraced(function*(owner) {
    if (yield* (yield* Cycles).missed(owner)) yield* (yield* LightRefresh).run(owner)
  }),
  skipIfOlderThan: Duration.minutes(15)
})
