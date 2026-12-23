import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { Captures } from "./Captures.ts"

/**
 * Captures past their retention, with their stored batches, deleted daily at 03:20 UTC.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const CapturesRetentionCron = measuredCron({
  name: "capture.retention",
  cron: "20 3 * * *",
  execute: Captures.use((captures) => Effect.asVoid(captures.sweep)),
  skipIfOlderThan: Duration.hours(1)
})
