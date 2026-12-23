import { SuggestionSummary, UPCOMING } from "@envoyos/tide-domain/api/SuggestionsApi"
import type { NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { isOriginal, SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"
import { and, asc, desc, eq, gt, gte, inArray, or, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { toSuggestion } from "./SuggestionRows.ts"
import { suggestions } from "./tables.ts"

// The kinds whose kept suggestions still wait for review: replies (`awaitsReview`).
const REPLIES = SuggestionKind.literals.filter((kind) => !isOriginal(kind))

/**
 * What Home shows of an account's open suggestions, counted and ordered in the database, so no page cap leaves any out.
 *
 * @stability unstable
 * @category services
 * @since 0.1.0
 */
export class SuggestionSummaries extends Context.Service<SuggestionSummaries, {
  readonly summary: (userId: UserId, account: AccountId) => Effect.Effect<SuggestionSummary, NotFound>
}>()("@envoyos/tide-server/SuggestionSummaries") {
  static readonly layer = Layer.effect(
    SuggestionSummaries,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts

      const summary = Effect.fn("SuggestionSummaries.summary")(function*(userId: UserId, account: AccountId) {
        yield* accounts.get(userId, account)
        const now = yield* DateTime.now
        const ofAccount = and(eq(suggestions.userId, userId), eq(suggestions.accountId, account))

        // `awaitsReview`, not past its time. Every such row is counted over the window, and only the first is read.
        const [reviewing, upcoming] = yield* Effect.all([
          db.select({ row: suggestions, review: sql<number>`count(*) over ()::int` }).from(suggestions).where(and(
            ofAccount,
            or(
              eq(suggestions.status, "proposed"),
              and(eq(suggestions.status, "kept"), inArray(suggestions.kind, REPLIES))
            ),
            gt(suggestions.expiresAt, now),
            sql`${suggestions.match}->>'confidence' is distinct from 'unsure'`
          )).orderBy(
            sql`case ${suggestions.priority} when 'now' then 0 when 'today' then 1 else 2 end`,
            asc(suggestions.expiresAt),
            desc(suggestions.createdAt),
            desc(suggestions.id)
          ).limit(1),
          db.select().from(suggestions).where(and(
            ofAccount,
            eq(suggestions.status, "scheduled"),
            gte(suggestions.scheduledAt, now)
          )).orderBy(asc(suggestions.scheduledAt), asc(suggestions.id)).limit(UPCOMING)
        ], { concurrency: "unbounded" }).pipe(Effect.orDie)

        const [first] = reviewing
        return new SuggestionSummary({
          review: first?.review ?? 0,
          next: first === undefined ? null : toSuggestion(first.row),
          upcoming: upcoming.map(toSuggestion)
        })
      })

      return SuggestionSummaries.of({ summary })
    })
  )
}
