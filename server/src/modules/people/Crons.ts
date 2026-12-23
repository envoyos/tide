import * as Duration from "effect/Duration"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { PeopleStats } from "./PeopleStats.ts"

/**
 * People stats recomputed whole once a night on each user's clock, looked for hourly.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const PeopleStatsCron = measuredCron({
  name: "people.stats",
  cron: "40 * * * *",
  execute: (owner) => PeopleStats.use((stats) => stats.sweep(owner)),
  skipIfOlderThan: Duration.minutes(30)
})
