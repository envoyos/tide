import { Duration, Effect } from "effect"

/**
 * Each task has its own signed UTC schedule and lease. Keep the old ten-minute ceiling for delayed work.
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const measuredCron = <A, E, R>(
  options: { name: string; cron: string; skipIfOlderThan: Duration.Duration; execute: Effect.Effect<A, E, R> }
) => ({
  name: options.name.toLowerCase(),
  cron: options.cron,
  expiry: Math.min(600000, Duration.toMillis(options.skipIfOlderThan)),
  execute: options.execute.pipe(Effect.asVoid, Effect.withSpan("Schedules." + options.name))
})
