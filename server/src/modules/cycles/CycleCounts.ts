// The numbers `Cycles` reports: what is new on an account when a cycle starts, and what the cycle wrote when it ends.
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { maxNewSuggestionsOf } from "@envoyos/tide-domain/cadence/Cadence"
import type { AccountNews, CycleCounts } from "@envoyos/tide-domain/cycles/Cycle"
import type { AccountId, CycleId, UserId } from "@envoyos/tide-domain/Ids"
import { WAITING_DAYS } from "@envoyos/tide-domain/people/Waiting"
import { and, count, eq, gte, inArray, isNull, notInArray, or, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { views } from "../activity/tables.ts"
import { interactions } from "../engagement/tables.ts"
import { ExperimentArms } from "../experiments/ExperimentArms.ts"
import { memory, memoryEvents } from "../memory/tables.ts"
import { peopleStats } from "../people/tables.ts"
import { suggestionEvents, suggestions } from "../suggestions/tables.ts"
import { replyWindows } from "../windows/tables.ts"

/**
 * Counts for a cycle's start and end, on the app's database.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const CycleCounting = Effect.gen(function*() {
  const db = yield* Database
  const arms = yield* ExperimentArms

  /** What is new on `account` since then, and what it still has open. */
  const newsOf = Effect.fnUntraced(function*(userId: UserId, account: Account, since: DateTime.Utc) {
    const id = account.id
    const total = (rows: Effect.Effect<Array<{ n: number }>, unknown>) =>
      rows.pipe(Effect.map(([row]) => row?.n ?? 0), Effect.orDie)

    // Only originals count against the cycle's budget; replies follow conversations.
    const proposed = yield* total(
      db.select({ n: count() }).from(suggestions).where(and(
        eq(suggestions.userId, userId),
        eq(suggestions.accountId, id),
        eq(suggestions.status, "proposed"),
        notInArray(suggestions.kind, ["reply", "mentionReply"])
      ))
    )
    const openSuggestions = yield* total(
      db.select({ n: count() }).from(suggestions).where(and(
        eq(suggestions.userId, userId),
        eq(suggestions.accountId, id),
        inArray(suggestions.status, ["proposed", "kept", "scheduled"])
      ))
    )
    const feedPosts = yield* total(
      db.select({ n: count() }).from(views).where(and(
        eq(views.userId, userId),
        eq(views.accountId, id),
        gte(views.at, since)
      ))
    )
    const mentions = yield* total(
      db.select({ n: count() }).from(interactions).where(and(
        eq(interactions.userId, userId),
        eq(interactions.accountId, id),
        inArray(interactions.kind, ["replied", "mentioned", "quoted"]),
        gte(interactions.at, since)
      ))
    )
    const peopleWaiting = yield* total(
      db.select({ n: count() }).from(peopleStats).where(and(
        eq(peopleStats.userId, userId),
        eq(peopleStats.accountId, id),
        gte(peopleStats.waitingSince, DateTime.subtractDuration(yield* DateTime.now, Duration.days(WAITING_DAYS)))
      ))
    )
    const openWindows = yield* total(
      db.select({ n: count() }).from(replyWindows).innerJoin(
        suggestions,
        and(eq(suggestions.userId, replyWindows.userId), eq(suggestions.id, replyWindows.suggestionId))
      ).where(and(
        eq(replyWindows.userId, userId),
        eq(replyWindows.accountId, id),
        eq(replyWindows.decision, "ping"),
        inArray(suggestions.status, ["proposed", "kept", "scheduled"])
      ))
    )
    const answers = yield* db.select({ kind: suggestionEvents.kind, n: count() }).from(suggestionEvents)
      .innerJoin(
        suggestions,
        and(eq(suggestions.userId, suggestionEvents.userId), eq(suggestions.id, suggestionEvents.suggestionId))
      ).where(and(
        eq(suggestionEvents.userId, userId),
        eq(suggestions.accountId, id),
        inArray(suggestionEvents.kind, ["posted", "skipped", "edited", "noted"]),
        gte(suggestionEvents.at, since)
      )).groupBy(suggestionEvents.kind).pipe(Effect.orDie)
    const answered = (kind: string) => answers.find((row) => row.kind === kind)?.n ?? 0
    const proposedMemory = yield* total(
      db.select({ n: count() }).from(memory).where(and(
        eq(memory.userId, userId),
        eq(memory.status, "proposed"),
        or(eq(memory.accountId, id), isNull(memory.accountId))
      ))
    )
    const running = yield* arms.running(userId, account.id)
    const [cadence] = yield* db.select({ data: memory.data }).from(memory).where(and(
      eq(memory.userId, userId),
      eq(memory.accountId, id),
      eq(memory.kind, "brief"),
      eq(memory.field, "cadence"),
      eq(memory.status, "active")
    )).pipe(Effect.orDie)

    return {
      accountId: account.id,
      handle: account.handle,
      openSuggestions,
      feedPosts,
      mentions,
      peopleWaiting,
      openWindows,
      posted: answered("posted"),
      skipped: answered("skipped"),
      edited: answered("edited"),
      noted: answered("noted"),
      proposedMemory,
      maxNewSuggestions: maxNewSuggestionsOf(cadence?.data?._tag === "cadence" ? cadence.data : null, proposed),
      experiment: running === null ? null : {
        id: running.experiment.id,
        question: running.experiment.question,
        variable: running.experiment.variable,
        arms: running.experiment.arms.map((arm) => ({
          ...arm,
          count: running.counts.find(([name]) => name === arm.name)?.[1] ?? 0
        })),
        nextArm: running.nextArm,
        due: running.due
      }
    } satisfies AccountNews
  })

  /** What a cycle wrote, from the events labelled with its id, per account. */
  const countsOf = Effect.fnUntraced(function*(userId: UserId, id: CycleId) {
    const suggestionRows = yield* db.select({
      accountId: suggestions.accountId,
      kind: suggestionEvents.kind,
      n: count()
    }).from(suggestionEvents).innerJoin(
      suggestions,
      and(eq(suggestions.userId, suggestionEvents.userId), eq(suggestions.id, suggestionEvents.suggestionId))
    ).where(and(
      eq(suggestionEvents.userId, userId),
      sql`${suggestionEvents.by}->>'cycleId' = ${id}`,
      inArray(suggestionEvents.kind, ["created", "updated", "withdrawn"])
    )).groupBy(suggestions.accountId, suggestionEvents.kind).pipe(Effect.orDie)
    const memoryRows = yield* db.select({ accountId: memory.accountId, kind: memoryEvents.kind, n: count() })
      .from(memoryEvents).innerJoin(
        memory,
        and(eq(memory.userId, memoryEvents.userId), eq(memory.id, memoryEvents.memoryId))
      ).where(and(
        eq(memoryEvents.userId, userId),
        sql`${memoryEvents.by}->>'cycleId' = ${id}`,
        inArray(memoryEvents.kind, ["created", "promoted", "retired"])
      )).groupBy(memory.accountId, memoryEvents.kind).pipe(Effect.orDie)

    const accountIds = [...new Set([...suggestionRows, ...memoryRows].map((row) => row.accountId))]
      // Memory for every account first, then each account in a fixed order.
      .sort((a, b) => (a ?? "").localeCompare(b ?? ""))
    const n = (
      rows: ReadonlyArray<{ accountId: AccountId | null; kind: string; n: number }>,
      accountId: AccountId | null,
      kind: string
    ) => rows.find((row) => row.accountId === accountId && row.kind === kind)?.n ?? 0
    const accountsCounted: CycleCounts["accounts"] = accountIds.map((accountId) => ({
      accountId,
      suggestions: {
        created: n(suggestionRows, accountId, "created"),
        updated: n(suggestionRows, accountId, "updated"),
        withdrawn: n(suggestionRows, accountId, "withdrawn")
      },
      memory: {
        written: n(memoryRows, accountId, "created"),
        promoted: n(memoryRows, accountId, "promoted"),
        retired: n(memoryRows, accountId, "retired")
      }
    }))
    return { accounts: accountsCounted }
  })

  return { newsOf, countsOf } as const
})
