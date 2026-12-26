// Reading suggestions, as `Suggestions` offers it: a page of them, and one with its events.
import { SuggestionDetail } from "@envoyos/tide-domain/api/SuggestionsApi"
import { NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, CycleId, ExperimentId, SuggestionId, UserId } from "@envoyos/tide-domain/Ids"
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"
import type { Priority, SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { fromString, toUUID } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { owned } from "./SuggestionMoves.ts"
import { toEvent, toSuggestion } from "./SuggestionRows.ts"
import { suggestionEvents, suggestions } from "./tables.ts"

/**
 * What `list` filters by; everything when left out.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SuggestionQuery {
  readonly account?: AccountId | undefined
  readonly statuses?: ReadonlyArray<SuggestionStatus> | undefined
  readonly kinds?: ReadonlyArray<SuggestionKind> | undefined
  readonly priorities?: ReadonlyArray<Priority> | undefined
  readonly ids?: ReadonlyArray<SuggestionId> | undefined
  /** Made in this cycle. */
  readonly cycle?: CycleId | undefined
  /** Written for this experiment. */
  readonly experiment?: ExperimentId | undefined
  /** Answering one of these posts. */
  readonly targets?: ReadonlyArray<string> | undefined
  /** Changed at or after this time. */
  readonly changedSince?: DateTime.Utc | undefined
  readonly pageSize?: number | undefined
  readonly pageToken?: string | undefined
}

/**
 * The reads, on the app's database.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const SuggestionReads = Effect.gen(function*() {
  const db = yield* Database
  const accounts = yield* Accounts

  const list = Effect.fn("Suggestions.list")(function*(userId: UserId, query: SuggestionQuery) {
    if (query.account !== undefined) yield* accounts.get(userId, query.account)
    const cursor = yield* cursorOf(query.pageToken)
    const size = query.pageSize ?? DEFAULT_PAGE_SIZE
    const key = sql<string>`${suggestions.id}::text`
    const among = <T extends string>(column: Parameters<typeof inArray>[0], values: ReadonlyArray<T> | undefined) =>
      values === undefined || values.length === 0 ? undefined : inArray(column, [...values])

    const rows = yield* db.select().from(suggestions).where(and(
      eq(suggestions.userId, userId),
      query.account === undefined ? undefined : eq(suggestions.accountId, query.account),
      among(suggestions.status, query.statuses),
      among(suggestions.kind, query.kinds),
      among(suggestions.priority, query.priorities),
      among(suggestions.id, query.ids),
      among(suggestions.targetPostId, query.targets),
      query.cycle === undefined ? undefined : eq(suggestions.cycleId, query.cycle),
      query.experiment === undefined
        ? undefined
        : eq(suggestions.experimentId, query.experiment),
      query.changedSince === undefined ? undefined : gte(suggestions.updatedAt, query.changedSince),
      before(suggestions.createdAt, key, cursor)
    )).orderBy(desc(suggestions.createdAt), desc(key)).limit(size + 1).pipe(Effect.orDie)
    return pageOf(
      rows,
      size,
      // The key is the id as Postgres orders it: its UUID's text.
      (row) => ({ at: row.createdAt.epochMilliseconds, key: toUUID(fromString(row.id, "suggestion")) }),
      (page) => page.map(toSuggestion)
    )
  })

  const eventsOf = (userId: UserId, id: SuggestionId) =>
    db.select().from(suggestionEvents).where(and(
      eq(suggestionEvents.userId, userId),
      eq(suggestionEvents.suggestionId, id)
    )).orderBy(asc(suggestionEvents.at), asc(suggestionEvents.id)).pipe(Effect.orDie)

  const get = Effect.fn("Suggestions.get")(function*(userId: UserId, id: SuggestionId) {
    const [row] = yield* db.select().from(suggestions).where(owned(userId, id)).pipe(Effect.orDie)
    if (row === undefined) return yield* new NotFound({ resource: "suggestion", id })
    return new SuggestionDetail({
      suggestion: toSuggestion(row),
      events: (yield* eventsOf(userId, id)).map(toEvent)
    })
  })

  return { list, get } as const
})
