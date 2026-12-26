import type { AccountId, CaptureId, UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { pageKindOf } from "@envoyos/tide-x/Pages"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { and, eq, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Predicate from "effect/Predicate"
import type { Transaction } from "../../platform/db/Database.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { Activity } from "../activity/Activity.ts"
import { Analytics } from "../analytics/Analytics.ts"
import { Engagement } from "../engagement/Engagement.ts"
import { People } from "../people/People.ts"
import { Posts } from "../posts/Posts.ts"
import { Trends } from "../trends/Trends.ts"
import { accountRows } from "./AccountRows.ts"
import type { storedRecordsOf } from "./BatchRecords.ts"
import { firstFailureOf, MAX_SAMPLES, type OperationTally, type ReadCapture } from "./Readings.ts"
import { captureOperations, parseFailures, unknownOperations } from "./tables.ts"

/**
 * What the security log says a verification came from.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const EXTENSION = { address: "", from: "the extension" }

/**
 * The operation `parse_failures` files records under that didn't read as records.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const UNREADABLE_RECORDS = "(unreadable records)"

/**
 * Everything a capture writes, in the caller's transaction; the effect returns the write. It answers the rows, how many
 * items failed, the posts deleted, and the accounts the capture's records belong to.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const captureWrites = Effect.gen(function*() {
  const accounts = yield* Accounts
  const posts = yield* Posts
  const people = yield* People
  const activity = yield* Activity
  const engagement = yield* Engagement
  const analytics = yield* Analytics
  const trends = yield* Trends

  return Effect.fnUntraced(function*(
    tx: Transaction,
    userId: UserId,
    captureId: CaptureId,
    loaded: {
      readonly row: { readonly receivedAt: DateTime.Utc }
      readonly stored: ReturnType<typeof storedRecordsOf>
      readonly read: ReadCapture
    },
    attribution: { readonly found: Map<string, AccountId>; readonly handles: Map<XUserId, string> }
  ) {
    const { read, stored } = loaded
    const { handles } = attribution
    // One parse of the user at a time. Row locks can't hold a post or person no parse has written yet, so two that
    // met the same new one would each keep only what they saw, and views would miss the author the other brought.
    yield* tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"captures:" + userId}, 0))`)

    // A copy: the accounts adopted here go with the transaction if it rolls back.
    const found = new Map(attribution.found)
    const known = (yield* accounts.list(userId)).map((account) => ({
      id: account.id,
      xUserId: account.xUserId,
      verified: account.verifiedAt !== null
    }))
    // A post's state needs its post: states of posts the capture didn't hold are left.
    const postIds = new Set<XPostId>(read.posts.map(({ post }) => post.id))

    // X accounts signed in that the user hasn't added are added here, so this capture's rows for them land too.
    for (const [viewer, handle] of handles) {
      if (found.has(viewer)) continue
      const account = yield* accounts.adopt(tx, userId, { xUserId: viewer, handle }, EXTENSION)
      if (account === undefined) continue
      found.set(viewer, account.id)
      if (!known.some((candidate) => candidate.id === account.id)) {
        known.push({ id: account.id, xUserId: account.xUserId, verified: true })
      }
    }
    const rows = accountRows(read, captureId, found, known)

    yield* people.save(tx, userId, read.people)
    yield* posts.save(tx, userId, read.posts)
    yield* posts.serve(tx, userId, rows.served)
    yield* posts.states(tx, userId, rows.states.filter((state) => postIds.has(state.xPostId)))
    const related = yield* people.relate(tx, userId, rows.relationships)
    yield* people.about(tx, userId, read.abouts)
    yield* people.recommend(tx, userId, rows.recommendations)
    yield* activity.save(tx, userId, rows.activity)
    const deleted = yield* posts.deleted(tx, userId, [
      ...postIds,
      ...rows.activity.actions.flatMap((action) =>
        action.kind === "deletePost" && Predicate.isString(action.xPostId) ? [action.xPostId] : []
      )
    ])
    yield* engagement.save(tx, userId, rows.engagement)
    yield* analytics.save(tx, userId, rows.analytics)
    yield* trends.save(tx, userId, rows.trends)
    if (read.unknown.length > 0) {
      yield* tx.insert(unknownOperations).values(read.unknown.map(({ index, record }) => ({
        userId,
        captureId,
        record: index,
        operation: record.operation,
        method: record.method,
        status: record.status,
        bytes: record.bytes,
        queryId: record.queryId ?? null,
        variableKeys: [...(record.variableKeys ?? [])],
        pagePath: record.pagePath,
        pageKind: pageKindOf(record.pagePath),
        seenAt: DateTime.makeUnsafe(record.capturedAt)
      }))).onConflictDoNothing()
    }

    // How each operation parsed, by this parser: written again whole, so a fixed parser leaves no failure behind.
    const tallies = new Map<string, OperationTally>(
      [...read.tallies].map(([operation, tally]) => [operation, { ...tally, samples: [...tally.samples] }])
    )
    for (const { failure, operation } of rows.failures) {
      const tally = tallies.get(operation)
      if (tally === undefined) continue
      tally.failures += 1
      if (tally.samples.length < MAX_SAMPLES) tally.samples.push(failure)
    }
    yield* tx.delete(captureOperations).where(
      and(eq(captureOperations.userId, userId), eq(captureOperations.captureId, captureId))
    )
    yield* tx.delete(parseFailures).where(
      and(eq(parseFailures.userId, userId), eq(parseFailures.captureId, captureId))
    )
    if (tallies.size > 0) {
      yield* tx.insert(captureOperations).values([...tallies].map(([operation, tally]) => ({
        userId,
        captureId,
        operation,
        responses: tally.responses,
        items: tally.items,
        failures: tally.failures,
        firstFailure: firstFailureOf(tally),
        parserVersion: PARSER_VERSION
      })))
    }
    const receivedAt = loaded.row.receivedAt
    const failing = [...tallies].filter(([, tally]) => tally.failures > 0).map(([operation, tally]) => ({
      userId,
      captureId,
      operation,
      parserVersion: PARSER_VERSION,
      count: tally.failures,
      samples: tally.samples,
      firstSeenAt: DateTime.makeUnsafe(tally.firstFailedAt ?? receivedAt.epochMilliseconds),
      lastSeenAt: DateTime.makeUnsafe(tally.lastFailedAt ?? receivedAt.epochMilliseconds)
    }))
    if (stored.quarantined.length > 0) {
      failing.push({
        userId,
        captureId,
        operation: UNREADABLE_RECORDS,
        parserVersion: PARSER_VERSION,
        count: stored.quarantined.length,
        samples: stored.quarantined.slice(0, MAX_SAMPLES).map(({ index, reason }) => ({
          path: `records[${index}]`,
          message: reason
        })),
        firstSeenAt: receivedAt,
        lastSeenAt: receivedAt
      })
    }
    if (failing.length > 0) yield* tx.insert(parseFailures).values(failing)

    const failures = [...tallies.values()].reduce((sum, tally) => sum + tally.failures, 0)
    return { rows, failures, deleted, found, related }
  })
})
