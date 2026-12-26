import type { CaptureStatus } from "@envoyos/tide-domain/capture/Rebuild"
import type { AccountId, CaptureId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { and, eq, sql } from "drizzle-orm"
import * as Cause from "effect/Cause"
import * as Context from "effect/Context"
import * as Data from "effect/Data"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import { Database } from "../../platform/db/Database.ts"
import { fromQueryError, mapDatabaseErrors } from "../../platform/db/DatabaseError.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import { Intents } from "../../roles/Intents.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { storedRecordsOf } from "./BatchRecords.ts"
import { diffOf, snapshotOf } from "./CaptureDiff.ts"
import { captureFollowUp } from "./CaptureFollowUp.ts"
import { captureWrites, EXTENSION } from "./CaptureWrites.ts"
import { gunzipText } from "./Gzip.ts"
import { type ReadCapture, readCapture } from "./Readings.ts"
import { accountCaptures, captureOperations, captures } from "./tables.ts"

/**
 * How a parse ended: the capture's status, the items that failed, and the records that didn't read.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ParseOutcome {
  readonly status: CaptureStatus
  readonly failures: number
  readonly quarantined: number
}

/**
 * What a dry run of a capture found: the items failing before and now, and per table the rows added and changed.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface CaptureDiff {
  readonly failuresBefore: number
  readonly failuresAfter: number
  readonly tables: Readonly<Record<string, { readonly added: number; readonly changed: number }>>
}

// Fails a dry run's transaction on purpose, so Postgres rolls it back, carrying what it found.
class RolledBack extends Data.TaggedError("RolledBack")<{ readonly diff: CaptureDiff }> {}

/**
 * Reads a stored capture into everything tide keeps of it, for its user, in one transaction: posts and people;
 * sightings, states and relationships; actions, clicks, views, videos, searches and sessions; notifications and who
 * engaged; analytics; trends and recommendations; requests tide doesn't read; and how each operation parsed (items,
 * failures and samples of them, by `PARSER_VERSION`). Each record belongs to the user's account the X account signed
 * in then is (learned from its handle when the account has no X id yet, and verified). An X account the user hasn't
 * added is added, already verified, in the same transaction (`Accounts.adopt`); one they archived, or one past their
 * limit, isn't, and its records write posts and people but nothing about an account, leaving the capture unattributed.
 * Then the accounts' posts are matched to the suggestions they came from and their analytics kept as outcomes
 * (`Publishing`), and the user's own posts' images are copied (`CopyOwnMedia`). A post an account deleted on X is
 * marked deleted, and the open suggestions answering it withdrawn (`Posting.targetsDeleted`). Parsing a capture again
 * changes nothing it wrote.
 *
 * A parse never loses a capture: a record that doesn't read is set aside (`quarantined`), an item that fails is
 * recorded, and a parse that stops (the stored batch unreadable, the parser throwing past a record, a write refused)
 * leaves the capture `failed` with why, to be read again by a rebuild.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class CaptureParsing extends Context.Service<CaptureParsing, {
  /** Parses the capture; `undefined` when the user has no such capture. */
  readonly parse: (userId: UserId, captureId: CaptureId) => Effect.Effect<ParseOutcome | undefined>
  /** What parsing the capture again would change, in a transaction rolled back: nothing is written. */
  readonly preview: (userId: UserId, captureId: CaptureId) => Effect.Effect<CaptureDiff | undefined>
}>()("@envoyos/tide-server/CaptureParsing") {
  static readonly layer = Layer.effect(
    CaptureParsing,
    Effect.gen(function*() {
      const db = yield* Database
      const storage = yield* ObjectStorage
      const accounts = yield* Accounts
      const queue = yield* Intents
      const write = yield* captureWrites
      const followUp = yield* captureFollowUp

      const owned = (userId: UserId, captureId: CaptureId) =>
        and(eq(captures.userId, userId), eq(captures.id, captureId))

      // The stored batch read back: its row, and its records (those that read, and those set aside), or why it can't be.
      const load = Effect.fnUntraced(function*(userId: UserId, captureId: CaptureId) {
        const [row] = yield* db.select().from(captures).where(owned(userId, captureId)).pipe(Effect.orDie)
        if (row === undefined) return undefined

        const object = yield* storage.get(row.storageKey).pipe(Effect.result)
        if (Result.isFailure(object)) {
          return { row, error: `The stored batch couldn't be read: ${String(object.failure.cause).slice(0, 200)}` }
        }
        const found = object.success
        if (Option.isNone(found)) return { row, error: "The stored batch is gone" }
        const text = yield* gunzipText(found.value.body).pipe(Effect.result)
        const json = Result.flatMap(text, (value) => Result.try(() => JSON.parse(value) as unknown))
        if (Result.isFailure(json)) return { row, error: "The stored batch isn't gzipped JSON" }
        const records = Predicate.hasProperty(json.success, "records") && Array.isArray(json.success.records)
          ? json.success.records as ReadonlyArray<unknown>
          : undefined
        if (records === undefined) return { row, error: "The stored batch has no records" }

        const sentAt = Predicate.hasProperty(json.success, "sentAt") && Predicate.isNumber(json.success.sentAt)
          ? json.success.sentAt
          : undefined
        const stored = storedRecordsOf(records)
        return { row, stored, read: readCapture(stored.records, { receivedAt: row.receivedAt, sentAt }) }
      })

      const markFailed = Effect.fnUntraced(function*(userId: UserId, captureId: CaptureId, error: string) {
        yield* db.update(captures).set({
          status: "failed",
          error: error.slice(0, 1000),
          parsedAt: yield* DateTime.now,
          parserVersion: PARSER_VERSION
        }).where(owned(userId, captureId)).pipe(Effect.orDie)
        yield* Effect.logWarning("A capture failed to parse", { userId, captureId, error: error.slice(0, 300) })
        return { status: "failed", failures: 0, quarantined: 0 } satisfies ParseOutcome
      })

      // The user's account each X account signed in is, learned and verified on the way; none when they haven't added it.
      // `handles` keeps each viewer's handle, for adding the ones they haven't. A dry run only matches accounts.
      const accountsOf = Effect.fnUntraced(function*(userId: UserId, read: ReadCapture, dryRun: boolean) {
        const mine = yield* accounts.list(userId)
        const records = [...read.responses.map(({ record }) => record), ...read.browsing.map(({ record }) => record)]
        const viewers = new Set(records.flatMap((record) => record.viewerId === null ? [] : [record.viewerId]))
        const found = new Map<string, AccountId>()
        const handles = new Map<XUserId, string>()
        for (const viewer of viewers) {
          let account = mine.find((candidate) => candidate.xUserId === viewer)
          // A tab can still show the previous account after a switch. Prefer the profile for the signed-in ID.
          const observed = new Set(
            records.flatMap((record) =>
              record.viewerId === viewer && record.viewerHandle ? [record.viewerHandle.toLowerCase()] : []
            )
          )
          const handle = read.handles.get(viewer) ?? (observed.size === 1 ? observed.values().next().value : undefined)
          if (handle !== undefined) handles.set(viewer, handle)
          if (dryRun) {
            if (account !== undefined) found.set(viewer, account.id)
            continue
          }
          if (account === undefined && handle !== undefined) {
            account = yield* accounts.identify(userId, handle, viewer)
          }
          if (account === undefined) continue
          yield* accounts.verify(userId, viewer, EXTENSION)
          found.set(viewer, account.id)
        }
        return { found, handles, viewers }
      })

      // Reads the capture and commits what it wrote; a stop here leaves the capture failed with why.
      const commit = Effect.fnUntraced(function*(userId: UserId, captureId: CaptureId) {
        const loaded = yield* load(userId, captureId)
        if (loaded === undefined) return undefined
        if ("error" in loaded) return yield* markFailed(userId, captureId, loaded.error)

        const attribution = yield* accountsOf(userId, loaded.read, false)
        const { read, stored } = loaded
        const quarantined = stored.quarantined.length
        const times = [
          ...read.responses.map(({ record }) => record.capturedAt),
          ...read.browsing.map(({ record }) => record.capturedAt)
        ]
        const now = yield* DateTime.now

        const { deleted, failures, related, rows, status } = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const written = yield* write(tx, userId, captureId, loaded, attribution)
          const status: CaptureStatus = stored.records.length === 0
            ? "quarantined"
            : written.failures > 0 || quarantined > 0
            ? "partial"
            : "parsed"
          yield* tx.update(captures).set({
            status,
            parsedAt: now,
            parserVersion: PARSER_VERSION,
            error: status === "quarantined" ? stored.quarantined[0]?.reason ?? null : null,
            attributed: [...attribution.viewers].every((viewer) => written.found.has(viewer)),
            accountIds: [...new Set(written.found.values())],
            quarantined,
            capturedFrom: times.length === 0 ? null : DateTime.makeUnsafe(Math.min(...times)),
            capturedTo: times.length === 0 ? null : DateTime.makeUnsafe(Math.max(...times)),
            flags: read.skew === 0 ? [] : ["clockSkew"]
          }).where(owned(userId, captureId))
          // In key order, so parses of the user lock these rows one way round.
          const accountIds = [...new Set(written.found.values())].sort()
          if (accountIds.length > 0) {
            yield* tx.insert(accountCaptures).values(
              accountIds.map((accountId) => ({ userId, accountId, lastReceivedAt: loaded.row.receivedAt }))
            ).onConflictDoUpdate({
              target: [accountCaptures.userId, accountCaptures.accountId],
              set: { lastReceivedAt: sql`excluded.last_received_at` },
              setWhere: sql`excluded.last_received_at > ${accountCaptures.lastReceivedAt}`
            })
          }
          for (const post of written.rows.ownMedia) yield* queue(userId, "media.copy", { post: post.id })
          return { ...written, status }
        })).pipe(
          mapDatabaseErrors,
          // A parse can meet another writer of the same rows, such as an account being removed: a lost deadlock rolls
          // this one back whole, so it runs again.
          Effect.retry({ while: (error) => error.reason === "contention", times: 3 }),
          Effect.orDie
        )

        return { status, failures, quarantined, committed: { deleted, rows, read, related } }
      })

      // The steps after the commit. The capture is already written, so a failure here is logged and leaves it parsed;
      // parsing it again repeats them.
      const parse = Effect.fn("CaptureParsing.parse")(function*(userId: UserId, captureId: CaptureId) {
        const outcome = yield* commit(userId, captureId).pipe(
          // A parse that stops leaves the capture failed with why; a rebuild reads it again. An interruption isn't one,
          // nor is a database that can't be reached now: the capture stays stored for its job's retry.
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause) || fromQueryError(Cause.squash(cause))?.isRetryable
              ? Effect.failCause(cause)
              : markFailed(userId, captureId, Cause.pretty(cause))
          )
        )
        if (outcome === undefined || !("committed" in outcome)) return outcome

        yield* followUp(userId, outcome.committed).pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.failCause(cause)
              : Effect.logWarning("A step after a capture's parse failed", { userId, captureId }, cause)
          )
        )
        const { failures, quarantined, status } = outcome
        return { status, failures, quarantined } satisfies ParseOutcome
      })

      const preview = Effect.fn("CaptureParsing.preview")(function*(userId: UserId, captureId: CaptureId) {
        const loaded = yield* load(userId, captureId)
        if (loaded === undefined) return undefined
        const before = yield* db.select({ failures: captureOperations.failures }).from(captureOperations).where(
          and(
            eq(captureOperations.userId, userId),
            eq(captureOperations.captureId, captureId)
          )
        ).pipe(Effect.orDie)
        const failuresBefore = before.reduce((sum, row) => sum + row.failures, 0)
        if ("error" in loaded) return { failuresBefore, failuresAfter: failuresBefore, tables: {} }

        const attribution = yield* accountsOf(userId, loaded.read, true)
        const postIds = [...new Set(loaded.read.posts.map(({ post }) => post.id))]
        const personIds = [...new Set(loaded.read.people.map(({ user }) => user.id))]
        return yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const start = yield* snapshotOf(tx, userId, postIds, personIds)
          const { failures } = yield* write(tx, userId, captureId, loaded, attribution)
          const end = yield* snapshotOf(tx, userId, postIds, personIds)
          return yield* new RolledBack({
            diff: { failuresBefore, failuresAfter: failures, tables: diffOf(start, end) }
          })
        })).pipe(
          Effect.catchTag("RolledBack", (rolledBack) => Effect.succeed(rolledBack.diff)),
          Effect.orDie
        )
      })

      return CaptureParsing.of({ parse, preview })
    })
  )
}
