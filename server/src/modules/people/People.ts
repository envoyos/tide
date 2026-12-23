import { changesOf } from "@envoyos/tide-domain/capture/ChangeHistory"
import type { AccountId, CaptureId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { type XAbout, type XRelationship, XUser } from "@envoyos/tide-domain/x/XUser"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { and, eq, inArray, sql } from "drizzle-orm"
import { chunksOf, groupBy } from "effect/Array"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import type { Executor } from "../../platform/db/Database.ts"
import {
  people,
  peopleSnapshots,
  recommendations,
  relationshipChanges,
  relationshipHistory,
  relationships
} from "./tables.ts"

/**
 * A person as a capture showed them, at `seenAt`; `unknown` is what the capture didn't hold of their profile.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SeenPerson {
  readonly user: XUser
  readonly seenAt: DateTime.Utc
  readonly unknown?: ReadonlyArray<keyof XUser> | undefined
}

/**
 * How a person stood towards one of the user's accounts, as of `seenAt`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface RelationshipSeen {
  readonly accountId: AccountId
  readonly xUserId: XUserId
  readonly relationship: XRelationship
  readonly seenAt: DateTime.Utc
}

/**
 * A person X recommended to one of the user's accounts, in one capture.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface RecommendationSeen {
  readonly accountId: AccountId
  readonly captureId: CaptureId
  readonly xUserId: XUserId
  readonly at: DateTime.Utc
}

// Postgres takes at most 65,535 parameters a statement: rows go in chunks well under that.
const CHUNK = 500

type Snapshot = Pick<XUser, "handle" | "name" | "bio" | "followers" | "following" | "posts">

const SNAPSHOT_FIELDS = { handle: true, name: true, bio: true, followers: true, following: true, posts: true }

const snapshotOf = (user: Snapshot): Snapshot => ({
  handle: user.handle,
  name: user.name,
  bio: user.bio,
  followers: user.followers,
  following: user.following,
  posts: user.posts
})

const sameSnapshot = (a: Snapshot, b: Snapshot) =>
  a.handle === b.handle && a.name === b.name && a.bio === b.bio && a.followers === b.followers &&
  a.following === b.following && a.posts === b.posts

/**
 * The people a user's captures showed, written from parsed captures: each as last seen, a snapshot wherever their
 * counts or profile changed, how they stand towards the user's accounts and when that changed (a follow, an
 * unfollow), "About this account", and who X recommended. Every write is idempotent.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class People extends Context.Service<People, {
  readonly save: (executor: Executor, userId: UserId, seen: ReadonlyArray<SeenPerson>) => Effect.Effect<void>
  /**
   * Writes how people stand towards the user's accounts, and a change wherever a newer sighting differs from the
   * stored one. A first sighting is no change: tide didn't know before. Succeeds with whether any pair's standing or
   * its history changed (a pair seen for the first time included), so the smart lists may have moved.
   */
  readonly relate: (
    executor: Executor,
    userId: UserId,
    seen: ReadonlyArray<RelationshipSeen>
  ) => Effect.Effect<boolean>
  /** Keeps "About this account" with the people it is about, those already written. */
  readonly about: (
    executor: Executor,
    userId: UserId,
    abouts: ReadonlyArray<{ readonly xUserId: XUserId; readonly about: XAbout }>
  ) => Effect.Effect<void>
  readonly recommend: (
    executor: Executor,
    userId: UserId,
    seen: ReadonlyArray<RecommendationSeen>
  ) => Effect.Effect<void>
}>()("@envoyos/tide-server/People") {
  static readonly layer = Layer.succeed(
    People,
    People.of({
      save: Effect.fn("People.save")(function*(executor: Executor, userId: UserId, seen: ReadonlyArray<SeenPerson>) {
        if (seen.length === 0) return
        const byPerson = groupBy(
          [...seen].sort((a, b) => a.seenAt.epochMilliseconds - b.seenAt.epochMilliseconds),
          (entry) => entry.user.id
        )

        // What is stored of these people, locked so two captures of the user merge one after the other. Rows are locked
        // in key order (byte order, as JS sorts them, across chunks too), so two parses can't wait on each other.
        const groups = Object.values(byPerson).sort((a, b) => a[0].user.id < b[0].user.id ? -1 : 1)
        const ids = groups.map((group) => group[0].user.id)
        const stored = new Map<XUserId, typeof people.$inferSelect>()
        for (const chunk of chunksOf(ids, CHUNK)) {
          const rows = yield* executor.select().from(people)
            .where(and(eq(people.userId, userId), inArray(people.xUserId, chunk)))
            .orderBy(sql`${people.xUserId} collate "C"`).for("update")
          for (const row of rows) stored.set(row.xUserId, row)
        }

        // Each person once: every sighting in time order, the stored profile in its place; a slim sighting keeps what
        // was known of the fields it didn't hold.
        const merged = groups.map((group) => {
          const id = group[0].user.id
          const before = stored.get(id)
          const timeline = [
            ...(before === undefined ? [] : [{ user: before.profile, seenAt: before.updatedAt, unknown: [] }]),
            ...group
          ].sort((a, b) => a.seenAt.epochMilliseconds - b.seenAt.epochMilliseconds)
          const profile = timeline.slice(1).reduce(
            (known, next) =>
              XUser.make(
                { ...next.user, ...Object.fromEntries((next.unknown ?? []).map((field) => [field, known[field]])) },
                { disableChecks: true }
              ),
            timeline[0]!.user
          )
          const seen = [
            ...group.map((entry) => entry.seenAt),
            ...(before === undefined ? [] : [before.firstSeenAt, before.updatedAt])
          ]
          return {
            userId,
            xUserId: id,
            handle: profile.handle,
            profile,
            firstSeenAt: seen.reduce((a, b) => DateTime.min(a, b)),
            updatedAt: seen.reduce((a, b) => DateTime.max(a, b)),
            parserVersion: PARSER_VERSION
          }
        })
        for (const chunk of chunksOf(merged, CHUNK)) {
          yield* executor.insert(people).values(chunk).onConflictDoUpdate({
            target: [people.userId, people.xUserId],
            set: {
              handle: sql`excluded.handle`,
              profile: sql`excluded.profile`,
              updatedAt: sql`excluded.updated_at`,
              firstSeenAt: sql`excluded.first_seen_at`,
              parserVersion: sql`excluded.parser_version`
            }
          })
        }

        // Snapshots wherever the counts or the profile differ from the ones before them in time, wherever that is.
        const history = new Map<XUserId, Array<{ at: number; value: Snapshot }>>()
        for (const chunk of chunksOf(ids, CHUNK)) {
          const rows = yield* executor.select().from(peopleSnapshots)
            .where(and(eq(peopleSnapshots.userId, userId), inArray(peopleSnapshots.xUserId, chunk)))
          for (const row of rows) {
            const list = history.get(row.xUserId) ?? []
            list.push({ at: row.capturedAt.epochMilliseconds, value: snapshotOf(row) })
            history.set(row.xUserId, list)
          }
        }
        const removed: Array<readonly [XUserId, number]> = []
        const inserted: Array<typeof peopleSnapshots.$inferInsert> = []
        for (const group of groups) {
          const id = group[0].user.id
          const changes = changesOf(
            history.get(id) ?? [],
            group.map((entry) => ({
              at: entry.seenAt.epochMilliseconds,
              value: snapshotOf(entry.user),
              unknown: (entry.unknown ?? []).filter((field): field is keyof Snapshot => field in SNAPSHOT_FIELDS)
            })),
            sameSnapshot,
            // A profile first seen without its counts isn't one with no followers: wait for a reading that has them.
            { unanchored: "skip" }
          )
          removed.push(...changes.remove.map((at) => [id, at] as const))
          inserted.push(
            ...changes.insert.map((point) => ({
              userId,
              xUserId: id,
              capturedAt: DateTime.makeUnsafe(point.at),
              ...point.value
            }))
          )
        }
        for (const chunk of chunksOf(removed, CHUNK)) {
          yield* executor.delete(peopleSnapshots).where(and(
            eq(peopleSnapshots.userId, userId),
            sql`(${peopleSnapshots.xUserId}, ${peopleSnapshots.capturedAt}) in (${
              sql.join(
                chunk.map(([id, at]) =>
                  sql`(${id}, ${sql.param(DateTime.makeUnsafe(at), peopleSnapshots.capturedAt)}::timestamptz)`
                ),
                sql`, `
              )
            })`
          ))
        }
        for (const chunk of chunksOf(inserted, CHUNK)) {
          yield* executor.insert(peopleSnapshots).values(chunk).onConflictDoNothing()
        }
      }, Effect.orDie),

      relate: Effect.fn("People.relate")(
        function*(executor: Executor, userId: UserId, seen: ReadonlyArray<RelationshipSeen>) {
          if (seen.length === 0) return false
          const keyOf = (accountId: string, xUserId: string) => `${accountId}:${xUserId}`
          const byPair = groupBy(seen, (entry) => keyOf(entry.accountId, entry.xUserId))
          const people = [...new Set(seen.map((entry) => entry.xUserId))]

          // Each pair's history. A pair standing from before the history was kept starts from its stored standing.
          const history = new Map<string, Array<{ at: number; value: XRelationship }>>()
          const current = new Map<string, typeof relationships.$inferSelect>()
          for (const chunk of chunksOf(people, CHUNK)) {
            const rows = yield* executor.select().from(relationshipHistory)
              .where(and(eq(relationshipHistory.userId, userId), inArray(relationshipHistory.xUserId, chunk)))
            for (const row of rows) {
              const key = keyOf(row.accountId, row.xUserId)
              const list = history.get(key) ?? []
              list.push({
                at: row.at.epochMilliseconds,
                value: { following: row.following, followedBy: row.followedBy }
              })
              history.set(key, list)
            }
            const standing = yield* executor.select().from(relationships)
              .where(and(eq(relationships.userId, userId), inArray(relationships.xUserId, chunk)))
            for (const row of standing) current.set(keyOf(row.accountId, row.xUserId), row)
          }

          // Every pair's writes worked out first, then sent as a few statements per table. Pairs in key order, so two
          // parses lock the same rows in the same order.
          const removedHistory: Array<{ readonly accountId: AccountId; readonly xUserId: XUserId; readonly at: Date }> =
            []
          const addedHistory: Array<typeof relationshipHistory.$inferInsert> = []
          const rederived: Array<{ readonly accountId: AccountId; readonly xUserId: XUserId; readonly from: Date }> = []
          const derived: Array<typeof relationshipChanges.$inferInsert> = []
          const standings: Array<typeof relationships.$inferInsert> = []
          let changed = false
          for (const key of Object.keys(byPair).sort()) {
            const group = byPair[key]!
            const { accountId, xUserId } = group[0]
            const before = current.get(key)
            const stored = history.get(key) ??
              (before === undefined ? [] : [{
                at: before.updatedAt.epochMilliseconds,
                value: { following: before.following, followedBy: before.followedBy }
              }])
            const seeded = !history.has(key) && before !== undefined
            const changes = changesOf(
              stored,
              group.map((entry) => ({ at: entry.seenAt.epochMilliseconds, value: entry.relationship })),
              (a, b) => a.following === b.following && a.followedBy === b.followedBy
            )
            for (const at of changes.remove) removedHistory.push({ accountId, xUserId, at: new Date(at) })
            for (const point of [...(seeded ? stored : []), ...changes.insert]) {
              addedHistory.push({ userId, accountId, xUserId, at: DateTime.makeUnsafe(point.at), ...point.value })
            }

            // The changes, read again from the history: each point that differs from the one before it. Changes from
            // before the history was kept stay.
            const removed = new Set(changes.remove)
            const timeline = [...stored.filter((point) => !removed.has(point.at)), ...changes.insert]
              .sort((a, b) => a.at - b.at)
            const first = timeline[0]
            if (first === undefined) continue
            rederived.push({ accountId, xUserId, from: new Date(first.at) })
            timeline.forEach((point, index) => {
              const previous = timeline[index - 1]
              if (previous === undefined) return
              const change = (kind: typeof relationshipChanges.$inferInsert["change"]) =>
                derived.push({ userId, accountId, xUserId, change: kind, at: DateTime.makeUnsafe(point.at) })
              if (previous.value.following !== point.value.following) {
                change(point.value.following ? "followed" : "unfollowed")
              }
              if (previous.value.followedBy !== point.value.followedBy) {
                change(point.value.followedBy ? "followedBy" : "unfollowedBy")
              }
            })

            // The standing now: the history's latest point.
            const last = timeline[timeline.length - 1]!
            changed ||= changes.insert.length > 0 || changes.remove.length > 0 || before === undefined ||
              before.following !== last.value.following || before.followedBy !== last.value.followedBy
            standings.push({
              userId,
              accountId,
              xUserId,
              following: last.value.following,
              followedBy: last.value.followedBy,
              updatedAt: DateTime.makeUnsafe(
                Math.max(
                  last.at,
                  before?.updatedAt.epochMilliseconds ?? 0,
                  ...group.map((entry) => entry.seenAt.epochMilliseconds)
                )
              ),
              parserVersion: PARSER_VERSION
            })
          }

          // Each table's deletes before its inserts: a point removed and written again in one parse stays.
          for (const chunk of chunksOf(removedHistory, CHUNK)) {
            yield* executor.delete(relationshipHistory).where(and(
              eq(relationshipHistory.userId, userId),
              sql`(${relationshipHistory.accountId}, ${relationshipHistory.xUserId}, ${relationshipHistory.at}) in (
                select * from unnest(
                  ${
                    sql.param(chunk.map((row) => relationshipHistory.accountId.mapToDriverValue(row.accountId)))
                  }::uuid[],
                  ${sql.param(chunk.map((row) => row.xUserId))}::text[],
                  ${sql.param(chunk.map((row) => row.at))}::timestamptz[]
                )
              )`
            ))
          }
          for (const chunk of chunksOf(addedHistory, CHUNK)) {
            yield* executor.insert(relationshipHistory).values(chunk).onConflictDoNothing()
          }
          for (const chunk of chunksOf(rederived, CHUNK)) {
            // `using`, not `exists`: Postgres then walks the key once per pair rather than hashing the user's changes.
            yield* executor.execute(sql`
              delete from ${relationshipChanges} using unnest(
                ${sql.param(chunk.map((row) => relationshipChanges.accountId.mapToDriverValue(row.accountId)))}::uuid[],
                ${sql.param(chunk.map((row) => row.xUserId))}::text[],
                ${sql.param(chunk.map((row) => row.from))}::timestamptz[]
              ) as pair(account_id, x_user_id, since)
              where ${eq(relationshipChanges.userId, userId)} and ${relationshipChanges.accountId} = pair.account_id
                and ${relationshipChanges.xUserId} = pair.x_user_id and ${relationshipChanges.at} >= pair.since
            `)
          }
          for (const chunk of chunksOf(derived, CHUNK)) {
            yield* executor.insert(relationshipChanges).values(chunk).onConflictDoNothing()
          }
          for (const chunk of chunksOf(standings, CHUNK)) {
            yield* executor.insert(relationships).values(chunk).onConflictDoUpdate({
              target: [relationships.userId, relationships.accountId, relationships.xUserId],
              set: {
                following: sql`excluded.following`,
                followedBy: sql`excluded.followed_by`,
                updatedAt: sql`excluded.updated_at`,
                parserVersion: sql`excluded.parser_version`
              }
            })
          }
          return changed
        },
        Effect.orDie
      ),

      about: Effect.fn("People.about")(function*(
        executor: Executor,
        userId: UserId,
        abouts: ReadonlyArray<{ readonly xUserId: XUserId; readonly about: XAbout }>
      ) {
        for (const { about, xUserId } of abouts) {
          yield* executor.update(people).set({ about }).where(
            and(eq(people.userId, userId), eq(people.xUserId, xUserId))
          )
        }
      }, Effect.orDie),

      recommend: Effect.fn("People.recommend")(
        function*(executor: Executor, userId: UserId, seen: ReadonlyArray<RecommendationSeen>) {
          for (const chunk of chunksOf(seen, CHUNK)) {
            yield* executor.insert(recommendations).values(chunk.map((entry) => ({
              userId,
              accountId: entry.accountId,
              captureId: entry.captureId,
              xUserId: entry.xUserId,
              at: entry.at
            }))).onConflictDoNothing()
          }
        },
        Effect.orDie
      )
    })
  )
}
