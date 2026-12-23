/**
 * The database failures a caller can act on, read from the Postgres error under a failed query.
 *
 * **Choosing between a typed failure and `Effect.orDie`.** A query fails with Drizzle's `EffectDrizzleQueryError` (or
 * Effect's `SqlError` for raw SQL). At each call site:
 *
 * 1. A unique index the caller expects to collide on (two writers racing for one slot, a name taken): catch it with
 *    `Effect.catchIf(isUniqueViolation("<index>"), () => new Conflict(...), Effect.die)` and fail with the domain
 *    error the caller answers, usually `Conflict`. Postgres code `23505`. Die on the rest in that same `catchIf`: a
 *    trailing `Effect.orDie` would turn the `Conflict` into a defect too.
 * 2. A transaction that can lose a serialization race or a deadlock (codes `40001`, `40P01`): pipe it through
 *    {@link mapDatabaseErrors} and retry the whole transaction while the reason is `contention`.
 * 3. A caller that can wait out an outage (connection lost, pool exhausted, lock or statement timeout): pipe it
 *    through {@link mapDatabaseErrors} and act on `unavailable`, as a worker that retries later or a middleware that
 *    answers `Unavailable`.
 * 4. Anything else is a defect: a bug (a syntax error, a violated check or foreign key, a unique index nobody expected
 *    to collide on) or an outage nobody on this path can handle. Keep `Effect.orDie`. The API's `DefectReporting`
 *    still answers a dead query that {@link fromQueryError} reads as retryable with `Unavailable`, so a client
 *    retries, and every other defect with `Internal`.
 *
 * A missing row is not a database failure: the query succeeds with no rows. Check the result at the site and fail
 * with `NotFound`.
 *
 * @since 0.1.0
 */
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import * as SqlError from "effect/sql/SqlError"

/**
 * A query failed in a way its caller can act on: `uniqueViolation` of `constraint` (the unique index), `contention`
 * (a serialization failure or deadlock: retry the transaction) or `unavailable` (the database can't be reached or
 * timed out: retry later). `cause` is the query's own error.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class DatabaseError
  extends Schema.TaggedError<DatabaseError>("@envoyos/tide-server/DatabaseError/DatabaseError")(
    "DatabaseError",
    {
      reason: Schema.Literals(["uniqueViolation", "contention", "unavailable"]),
      constraint: Schema.optionalKey(Schema.String),
      cause: Schema.Defect()
    }
  )
{
  /** Whether running the same work again later can succeed. */
  get isRetryable(): boolean {
    return this.reason !== "uniqueViolation"
  }
}

// Drizzle wraps the client's `SqlError` in a `Cause`.
const sqlErrorOf = (error: unknown): SqlError.SqlError | undefined => {
  if (SqlError.isSqlError(error)) return error
  if (!(error instanceof EffectDrizzleQueryError) || !Cause.isCause(error.cause)) return undefined
  const failure = Cause.squash(error.cause)
  return SqlError.isSqlError(failure) ? failure : undefined
}

/**
 * The {@link DatabaseError} a failed query's error stands for, or `undefined` when it is a defect. Takes a Drizzle
 * query error, a `SqlError`, or a `DatabaseError` (returned as it is), so it also reads a defect.
 *
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const fromQueryError = (error: unknown): DatabaseError | undefined => {
  if (error instanceof DatabaseError) return error
  const sqlError = sqlErrorOf(error)
  switch (sqlError?.reason._tag) {
    case "UniqueViolation":
      return new DatabaseError({ reason: "uniqueViolation", constraint: sqlError.reason.constraint, cause: error })
    case "SerializationError":
    case "DeadlockError":
      return new DatabaseError({ reason: "contention", cause: error })
    case "ConnectionError":
    case "LockTimeoutError":
    case "StatementTimeoutError":
      return new DatabaseError({ reason: "unavailable", cause: error })
    default:
      return undefined
  }
}

const isQueryError = (error: unknown): error is EffectDrizzleQueryError | SqlError.SqlError =>
  error instanceof EffectDrizzleQueryError || SqlError.isSqlError(error)

/**
 * Fails with a {@link DatabaseError} where the caller can act on a query's failure, and dies on every other database
 * failure. Other errors pass through.
 *
 * @stability unstable
 * @category combinators
 * @since 0.1.0
 */
export const mapDatabaseErrors = <A, E, R>(
  self: Effect.Effect<A, E, R>
): Effect.Effect<A, Exclude<E, EffectDrizzleQueryError | SqlError.SqlError> | DatabaseError, R> =>
  Effect.catch(
    self,
    (error): Effect.Effect<never, Exclude<E, EffectDrizzleQueryError | SqlError.SqlError> | DatabaseError> => {
      // TypeScript can't narrow a generic `E` by a type guard's negation.
      if (!isQueryError(error)) return Effect.fail(error as Exclude<E, EffectDrizzleQueryError | SqlError.SqlError>)
      const mapped = fromQueryError(error)
      return mapped === undefined ? Effect.die(error) : Effect.fail(mapped)
    }
  )

/**
 * Whether `error` is a query's violation of the unique index `constraint`, mapped or not.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isUniqueViolation = (constraint: string) => (error: unknown): boolean => {
  const mapped = fromQueryError(error)
  return mapped?.reason === "uniqueViolation" && mapped.constraint === constraint
}
