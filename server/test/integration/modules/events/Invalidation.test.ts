import { PgClient } from "@effect/sql-pg/PgClient"
import { assert, it } from "@effect/vitest"
import { Effect, Fiber, Layer, Option, Stream } from "effect"

import { invalidation } from "../../../../src/modules/events/Invalidation.ts"
import { Invalidation } from "../../../../src/modules/events/LiveEvents.ts"
import { TestDatabase } from "../../../utils/TestStores.ts"

it.live("another process invalidates Tide views without exposing the notification payload", () =>
  Effect.gen(function*() {
    const sql = yield* PgClient
    const remote = yield* Invalidation
    const next = yield* Stream.runHead(remote.changes).pipe(Effect.forkChild({ startImmediately: true }))

    yield* sql.notify("tide_refresh", "another-process")
    assert.deepStrictEqual(Option.getOrThrow(yield* Fiber.join(next)), { _tag: "Refresh" })
  }).pipe(
    Effect.provide(invalidation.pipe(Layer.provideMerge(TestDatabase))),
    Effect.timeout("5 seconds")
  ))
