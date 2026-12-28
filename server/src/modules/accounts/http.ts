import { TideApi } from "@envoyos/tide-domain/Api"
import type { UserId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import { Database } from "../../platform/db/Database.ts"
import { requestClient } from "../audit/AuditLog.ts"
import { requireScope, requireSession } from "../auth/Authentication.ts"
import { Captures } from "../capture/Captures.ts"
import { AccountOverviews } from "./AccountOverviews.ts"
import { Accounts } from "./Accounts.ts"

/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const AccountsHandlers = HttpApiBuilder.group(
  TideApi,
  "accounts",
  Effect.fn(function*(handlers) {
    const accounts = yield* Accounts
    const captures = yield* Captures
    const overviews = yield* AccountOverviews
    const db = yield* Database
    // Captures from this X account, uploaded before the user added it, are parsed again for it as jobs committed with
    // the account: the answer doesn't wait for them, and a restart can't lose them.
    const attributed = <A, E>(userId: UserId, change: Effect.Effect<A, E>) =>
      db.transaction(() => Effect.tap(change, () => captures.attributePending(userId))).pipe(
        Effect.catchTag("SqlError", Effect.die)
      )

    return handlers.handleAll({
      list: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        return yield* accounts.list(user.id, { archived: query.archived === "true" ? "only" : undefined })
      }),
      overview: Effect.fn(function*() {
        const user = yield* requireScope("read")
        return yield* overviews.list(user.id)
      }),
      get: Effect.fn(function*({ params }) {
        const user = yield* requireScope("read")
        return yield* accounts.get(user.id, params.id)
      }),
      goal: Effect.fn(function*({ params }) {
        const user = yield* requireScope("read")
        return yield* overviews.goal(user.id, params.id)
      }),
      create: Effect.fn(function*({ payload }) {
        const user = yield* requireScope("write")
        return yield* attributed(user.id, accounts.create(user.id, payload))
      }),
      update: Effect.fn(function*({ params, payload }) {
        const user = yield* requireScope("write")
        return yield* accounts.update(user.id, params.id, payload)
      }),
      archive: Effect.fn(function*({ params }) {
        const user = yield* requireScope("write")
        return yield* accounts.archive(user.id, params.id)
      }),
      restore: Effect.fn(function*({ params }) {
        const user = yield* requireScope("write")
        return yield* attributed(user.id, accounts.restore(user.id, params.id))
      }),
      delete: Effect.fn(function*({ params }) {
        const { user } = yield* requireSession
        yield* accounts.remove(user.id, params.id, yield* requestClient)
      })
    })
  })
)
