import * as Duration from "effect/Duration"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { Memory } from "./Memory.ts"

/**
 * Temporary facts past their time and proposals untouched for 30 days retired, hourly.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MemoryExpiryCron = measuredCron({
  name: "memory.expire",
  cron: "50 * * * *",
  execute: (owner) => Memory.use((memory) => memory.expire(owner)),
  skipIfOlderThan: Duration.minutes(30)
})
