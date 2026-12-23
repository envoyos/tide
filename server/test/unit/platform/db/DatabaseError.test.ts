import { assert, describe, it } from "@effect/vitest"
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core"
import { Cause, Effect, Exit } from "effect"
import * as SqlError from "effect/sql/SqlError"

import {
  DatabaseError,
  fromQueryError,
  isUniqueViolation,
  mapDatabaseErrors
} from "../../../../src/platform/db/DatabaseError.ts"

// A query that failed in Postgres, as Drizzle reports it.
const failedQuery = (reason: SqlError.SqlErrorReason) =>
  new EffectDrizzleQueryError({
    query: "insert into cycles",
    params: [],
    cause: Cause.fail(new SqlError.SqlError({ reason }))
  })

const cause = new Error("from Postgres")

describe("fromQueryError", () => {
  it.each(
    [
      ["23505", new SqlError.UniqueViolation({ cause, constraint: "cycles_user_running_idx" }), "uniqueViolation"],
      ["40001", new SqlError.SerializationError({ cause }), "contention"],
      ["40P01", new SqlError.DeadlockError({ cause }), "contention"],
      ["a lost connection", new SqlError.ConnectionError({ cause }), "unavailable"],
      ["55P03", new SqlError.LockTimeoutError({ cause }), "unavailable"],
      ["57014", new SqlError.StatementTimeoutError({ cause }), "unavailable"],
      ["a syntax error", new SqlError.SqlSyntaxError({ cause }), undefined],
      ["a check or foreign key", new SqlError.ConstraintError({ cause }), undefined],
      ["an unknown failure", new SqlError.UnknownError({ cause }), undefined]
    ] as const
  )("%s", (_, reason, expected) => {
    assert.strictEqual(fromQueryError(failedQuery(reason))?.reason, expected)
    assert.strictEqual(fromQueryError(new SqlError.SqlError({ reason }))?.reason, expected)
  })

  it("names the unique index a write collided on", () => {
    const collided = failedQuery(new SqlError.UniqueViolation({ cause, constraint: "cycles_user_running_idx" }))

    assert.strictEqual(fromQueryError(collided)?.constraint, "cycles_user_running_idx")
    assert.isTrue(isUniqueViolation("cycles_user_running_idx")(collided))
    assert.isFalse(isUniqueViolation("memory_user_brief_active_idx")(collided))
    assert.isFalse(isUniqueViolation("cycles_user_running_idx")(new Error("not a query")))
  })
})

describe("mapDatabaseErrors", () => {
  it.effect("fails with what a caller can act on and dies on a defect", () =>
    Effect.gen(function*() {
      const contention = yield* Effect.fail(failedQuery(new SqlError.SerializationError({ cause }))).pipe(
        mapDatabaseErrors,
        Effect.flip
      )
      const defect = yield* Effect.fail(failedQuery(new SqlError.SqlSyntaxError({ cause }))).pipe(
        mapDatabaseErrors,
        Effect.exit
      )

      assert.instanceOf(contention, DatabaseError)
      assert.isTrue(contention.isRetryable)
      assert.isTrue(Exit.hasDies(defect))
    }))
})
