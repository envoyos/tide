/**
 * Broadcast refresh signals across Tide replicas without sending account or post identifiers.
 * @stability unstable
 * @since 0.0.1
 */
import { PgClient } from "@effect/sql-pg/PgClient"
import type { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import { Deferred, Effect, Layer, PubSub, Schedule, Schema, Stream } from "effect"
import { randomUUID } from "node:crypto"

import { Invalidation } from "./LiveEvents.ts"

/** The listener reserves one connection for its lifetime. */
export class InsufficientPool extends Schema.TaggedError<InsufficientPool>()("InsufficientPool", {}) {
  override get message() {
    return "Set DATABASE_POOL_MAX to at least 2 for Tide."
  }
}

/**
 * One listener per process. Re-read all views after reconnecting because NOTIFY has no replay.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const invalidation = Layer.effect(
  Invalidation,
  Effect.gen(function*() {
    const sql = yield* PgClient
    if ((yield* sql.poolStats).max < 2) return yield* new InsufficientPool()

    const ready = yield* Deferred.make<void>()
    const source = randomUUID()
    const hub = yield* PubSub.sliding<LiveEvent>(1)
    const refresh = PubSub.publish(hub, { _tag: "Refresh" })

    yield* Effect.scoped(Effect.gen(function*() {
      const queue = yield* sql.listen("tide_refresh")
      yield* refresh
      yield* Deferred.succeed(ready, undefined)

      yield* Stream.fromQueue(queue).pipe(
        Stream.filter((message) => message.payload !== source),
        Stream.runForEach(() => refresh)
      )
    })).pipe(
      Effect.tapError(() => Effect.logWarning("Tide refresh listener disconnected")),
      Effect.retry(Schedule.spaced("2 seconds")),
      Effect.forkScoped
    )

    yield* Deferred.await(ready).pipe(Effect.timeout("10 seconds"))

    return Invalidation.of({
      publish: () =>
        sql.notify("tide_refresh", source).pipe(
          Effect.catch(() => Effect.logWarning("Tide could not notify other replicas"))
        ),
      changes: Stream.fromPubSub(hub)
    })
  })
)
