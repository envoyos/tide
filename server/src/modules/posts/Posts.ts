import { changesOf, type Sighting } from "@envoyos/tide-domain/capture/ChangeHistory"
import type { AccountId, CaptureId, UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { mergeSightings } from "@envoyos/tide-domain/posts/Sightings"
import { XPost, type XPostState } from "@envoyos/tide-domain/x/XPost"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import type { FeedEntry } from "@envoyos/tide-x/Responses"
import { and, eq, inArray, isNull, max, min, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { chunksOf, groupBy } from "effect/Array"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import type { Executor } from "../../platform/db/Database.ts"
import { actions, views } from "../activity/tables.ts"
import { postMetrics, posts, postStates, sightings } from "./tables.ts"

/**
 * A post as a capture showed it, at `seenAt`; `unknownCounts` are counts the capture didn't hold (set to 0).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SeenPost {
  readonly post: XPost
  readonly seenAt: DateTime.Utc
  readonly unknownCounts?: ReadonlyArray<keyof XPost["counts"]> | undefined
}

/**
 * A post a feed served to one of the user's accounts, in the capture's response `record`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ServedPost {
  readonly accountId: AccountId
  readonly captureId: CaptureId
  readonly record: number
  readonly surface: string
  readonly entry: FeedEntry
  /** The served post's author: a sighting is kept only with its post. */
  readonly authorXUserId: XUserId
  readonly servedAt: DateTime.Utc
}

/**
 * What one of the user's accounts had done to a post, as of `seenAt`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface PostStateSeen {
  readonly accountId: AccountId
  readonly xPostId: XPostId
  readonly state: XPostState
  readonly seenAt: DateTime.Utc
}

// Postgres takes at most 65,535 parameters a statement: rows go in chunks well under that.
const CHUNK = 500

// Views a sighting didn't show aren't views it saw drop to nothing.
const unknownOf = (unknown: ReadonlyArray<keyof XPost["counts"]>, views: number | null) =>
  views === null && !unknown.includes("views") ? [...unknown, "views" as const] : unknown

const sameCounts = (a: XPost["counts"], b: XPost["counts"]) =>
  a.views === b.views && a.likes === b.likes && a.replies === b.replies && a.reposts === b.reposts &&
  a.quotes === b.quotes && a.bookmarks === b.bookmarks

/**
 * The posts a user's captures held, written from parsed captures: each post as known from every sighting (the latest
 * sighting's counts and what can change, a slimmer sighting never erasing what a fuller one showed: `mergeSightings`),
 * its counts' history, where feeds served it and what the user's accounts had done to it. Every write is idempotent and
 * independent of the order captures are parsed in: re-parsing a capture changes nothing it already wrote, and a late
 * capture older than what is stored lands in its place.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Posts extends Context.Service<Posts, {
  /**
   * Upserts the posts (merged with what was stored, in time order) and keeps their counts' history of changes. The
   * account's actions on them and views of them written before they arrived get their author.
   */
  readonly save: (executor: Executor, userId: UserId, seen: ReadonlyArray<SeenPost>) => Effect.Effect<void>
  readonly serve: (executor: Executor, userId: UserId, served: ReadonlyArray<ServedPost>) => Effect.Effect<void>
  /**
   * Marks deleted the posts among `ids` that an account's `deletePost` action names, at the earliest such action, and
   * returns those newly marked. Called with every post a capture saved and every post it saw deleted, so a deletion
   * seen before or after its post lands either way.
   */
  readonly deleted: (executor: Executor, userId: UserId, ids: ReadonlyArray<XPostId>) => Effect.Effect<Array<XPostId>>
  readonly states: (executor: Executor, userId: UserId, states: ReadonlyArray<PostStateSeen>) => Effect.Effect<void>
}>()("@envoyos/tide-server/Posts") {
  static readonly layer = Layer.succeed(
    Posts,
    Posts.of({
      save: Effect.fn("Posts.save")(function*(executor: Executor, userId: UserId, seen: ReadonlyArray<SeenPost>) {
        if (seen.length === 0) return
        const byPost = groupBy(
          [...seen].sort((a, b) => a.seenAt.epochMilliseconds - b.seenAt.epochMilliseconds),
          (entry) => entry.post.id
        )

        // What is stored of these posts, locked so two captures of the user merge one after the other. Rows are locked
        // in key order (byte order, as JS sorts them, across chunks too), so two parses can't wait on each other.
        const groups = Object.values(byPost).sort((a, b) => a[0].post.id < b[0].post.id ? -1 : 1)
        const ids = groups.map((group) => group[0].post.id)
        const stored = new Map<
          XPostId,
          { readonly post: XPost; readonly firstSeenAt: DateTime.Utc; readonly lastSeenAt: DateTime.Utc }
        >()
        for (const chunk of chunksOf(ids, CHUNK)) {
          const rows = yield* executor.select({
            xPostId: posts.xPostId,
            post: posts.post,
            firstSeenAt: posts.firstSeenAt,
            lastSeenAt: posts.lastSeenAt
          }).from(posts)
            .where(and(eq(posts.userId, userId), inArray(posts.xPostId, chunk)))
            .orderBy(sql`${posts.xPostId} collate "C"`).for("update")
          for (const row of rows) stored.set(row.xPostId, row)
        }

        // The counts' history: a row wherever they differ from the ones before them in time, wherever that is. A row
        // keeps the counts its sighting didn't show, so a capture that lands before it fills them again. Only the part a
        // sighting can change is read: from the point before the post's earliest sighting on.
        const history = new Map<XPostId, Array<Sighting<XPost["counts"]>>>()
        for (const chunk of chunksOf(groups, CHUNK)) {
          const wanted = sql`unnest(array[${
            sql.join(chunk.map((group) => sql`${group[0].post.id}`), sql`, `)
          }]::text[], array[${
            sql.join(chunk.map((group) => sql.param(group[0].seenAt, postMetrics.capturedAt)), sql`, `)
          }]::timestamptz[]) as wanted(x_post_id, since)`
          const anchor = alias(postMetrics, "anchor")
          const from = executor.select({ at: max(anchor.capturedAt) }).from(anchor).where(and(
            eq(anchor.userId, userId),
            sql`${anchor.xPostId} = wanted.x_post_id`,
            sql`${anchor.capturedAt} < wanted.since`
          ))
          const window = executor.select().from(postMetrics).where(and(
            eq(postMetrics.userId, userId),
            sql`${postMetrics.xPostId} = wanted.x_post_id`,
            sql`${postMetrics.capturedAt} >= coalesce((${from}), wanted.since)`
          )).as("window")
          const rows = yield* executor.select({
            xPostId: window.xPostId,
            capturedAt: window.capturedAt,
            views: window.views,
            likes: window.likes,
            replies: window.replies,
            reposts: window.reposts,
            quotes: window.quotes,
            bookmarks: window.bookmarks,
            unknownCounts: window.unknownCounts
          }).from(wanted).innerJoinLateral(window, sql`true`)
          for (const row of rows) {
            const list = history.get(row.xPostId) ?? []
            list.push({
              at: row.capturedAt.epochMilliseconds,
              value: {
                views: row.views,
                likes: row.likes,
                replies: row.replies,
                reposts: row.reposts,
                quotes: row.quotes,
                bookmarks: row.bookmarks
              },
              unknown: unknownOf(row.unknownCounts, row.views)
            })
            history.set(row.xPostId, list)
          }
        }
        const changes = new Map(
          groups.map((group) => {
            const id = group[0].post.id
            const points = history.get(id) ?? []
            const next = changesOf(
              points,
              group.map((entry) => ({
                at: entry.seenAt.epochMilliseconds,
                value: entry.post.counts,
                unknown: unknownOf(entry.unknownCounts ?? [], entry.post.counts.views)
              })),
              sameCounts
            )
            const removed = new Set(next.remove)
            const latest = [...points.filter((point) => !removed.has(point.at)), ...next.insert]
              .reduce<Sighting<XPost["counts"]> | undefined>(
                (a, b) => a === undefined || b.at > a.at ? b : a,
                undefined
              )
            return [id, { ...next, counts: latest?.value }] as const
          })
        )

        // Each post once: every sighting merged in time order, the stored post in its place among them, with the
        // counts its history holds last (a late capture fills what a later sighting didn't show).
        const merged = groups.map((group) => {
          const id = group[0].post.id
          const before = stored.get(id)
          const timeline = [
            ...(before === undefined ? [] : [{ post: before.post, seenAt: before.lastSeenAt, unknownCounts: [] }]),
            ...group
          ].sort((a, b) => a.seenAt.epochMilliseconds - b.seenAt.epochMilliseconds)
          const latest = timeline.slice(1).reduce(
            (known, next) => mergeSightings(known, next.post, next.unknownCounts ?? []),
            timeline[0]!.post
          )
          const counts = changes.get(id)?.counts
          const post = counts === undefined ? latest : XPost.make({ ...latest, counts })
          const seen = [
            ...group.map((entry) => entry.seenAt),
            ...(before === undefined ? [] : [before.firstSeenAt, before.lastSeenAt])
          ]
          return {
            userId,
            xPostId: id,
            authorXUserId: post.authorId,
            post,
            text: post.text,
            createdAt: post.createdAt,
            firstSeenAt: seen.reduce((a, b) => DateTime.min(a, b)),
            lastSeenAt: seen.reduce((a, b) => DateTime.max(a, b)),
            parserVersion: PARSER_VERSION
          }
        })
        for (const chunk of chunksOf(merged, CHUNK)) {
          yield* executor.insert(posts).values(chunk).onConflictDoUpdate({
            target: [posts.userId, posts.xPostId],
            set: {
              authorXUserId: sql`excluded.author_x_user_id`,
              post: sql`excluded.post`,
              text: sql`excluded.text`,
              createdAt: sql`excluded.created_at`,
              firstSeenAt: sql`excluded.first_seen_at`,
              lastSeenAt: sql`excluded.last_seen_at`,
              parserVersion: sql`excluded.parser_version`
            }
          })
          // Actions and views written before their post (it came in a later capture) get its author: one statement a
          // chunk, the chunk in key order. Every save fills them, so a row a concurrent parse wrote unseen is filled the
          // next time its post is seen.
          const saved = sql`unnest(array[${
            sql.join(chunk.map((row) => sql`${row.xPostId}`), sql`, `)
          }]::text[], array[${
            sql.join(chunk.map((row) => sql`${row.authorXUserId}`), sql`, `)
          }]::text[]) as saved(x_post_id, author)`
          yield* executor.execute(sql`with acted as (
            update ${actions} set author_x_user_id = saved.author from ${saved}
            where ${
              eq(actions.userId, userId)
            } and ${actions.xPostId} = saved.x_post_id and ${actions.authorXUserId} is null
          )
          update ${views} set author_x_user_id = saved.author from ${saved}
          where ${eq(views.userId, userId)} and ${views.xPostId} = saved.x_post_id and ${views.authorXUserId} is null`)
        }

        const removed = [...changes].flatMap(([id, { remove }]) => remove.map((at) => [id, at] as const))
        for (const chunk of chunksOf(removed, CHUNK)) {
          yield* executor.delete(postMetrics).where(and(
            eq(postMetrics.userId, userId),
            sql`(${postMetrics.xPostId}, ${postMetrics.capturedAt}) in (${
              sql.join(
                chunk.map(([id, at]) =>
                  sql`(${id}, ${sql.param(DateTime.makeUnsafe(at), postMetrics.capturedAt)}::timestamptz)`
                ),
                sql`, `
              )
            })`
          ))
        }
        const inserted = [...changes].flatMap(([id, { insert }]) =>
          insert.map((point) => ({
            userId,
            xPostId: id,
            capturedAt: DateTime.makeUnsafe(point.at),
            ...point.value,
            unknownCounts: [...(point.unknown ?? [])]
          }))
        )
        for (const chunk of chunksOf(inserted, CHUNK)) {
          yield* executor.insert(postMetrics).values(chunk).onConflictDoNothing()
        }
      }, Effect.orDie),

      serve: Effect.fn("Posts.serve")(function*(executor: Executor, userId: UserId, served: ReadonlyArray<ServedPost>) {
        for (const chunk of chunksOf(served, CHUNK)) {
          yield* executor.insert(sightings).values(chunk.map((sighting) => ({
            userId,
            accountId: sighting.accountId,
            captureId: sighting.captureId,
            record: sighting.record,
            xPostId: sighting.entry.postId,
            authorXUserId: sighting.authorXUserId,
            surface: sighting.surface,
            position: sighting.entry.position,
            promoted: sighting.entry.promoted,
            socialContext: sighting.entry.socialContext,
            servedAt: sighting.servedAt
          }))).onConflictDoNothing()
        }
      }, Effect.orDie),

      deleted: Effect.fn("Posts.deleted")(function*(executor: Executor, userId: UserId, ids: ReadonlyArray<XPostId>) {
        if (ids.length === 0) return []
        const marked: Array<XPostId> = []
        for (const chunk of chunksOf([...new Set(ids)], CHUNK)) {
          const gone = executor.select({ xPostId: actions.xPostId, at: min(actions.at).as("at") }).from(actions).where(
            and(eq(actions.userId, userId), eq(actions.kind, "deletePost"), inArray(actions.xPostId, chunk))
          ).groupBy(actions.xPostId).as("gone")
          const rows = yield* executor.update(posts).set({ deletedAt: sql`${gone.at}` }).from(gone).where(and(
            eq(posts.userId, userId),
            eq(posts.xPostId, gone.xPostId),
            isNull(posts.deletedAt)
          )).returning({ xPostId: posts.xPostId })
          marked.push(...rows.map((row) => row.xPostId))
        }
        return marked
      }, Effect.orDie),

      states: Effect.fn("Posts.states")(
        function*(executor: Executor, userId: UserId, states: ReadonlyArray<PostStateSeen>) {
          // The latest per account and post: one statement can't upsert a row twice.
          const latest = new Map<string, PostStateSeen>()
          for (const state of states) {
            const key = `${state.accountId}:${state.xPostId}`
            const before = latest.get(key)
            if (before === undefined || before.seenAt.epochMilliseconds <= state.seenAt.epochMilliseconds) {
              latest.set(key, state)
            }
          }
          for (const chunk of chunksOf([...latest.values()], CHUNK)) {
            yield* executor.insert(postStates).values(chunk.map((state) => ({
              userId,
              accountId: state.accountId,
              xPostId: state.xPostId,
              ...state.state,
              updatedAt: state.seenAt
            }))).onConflictDoUpdate({
              target: [postStates.userId, postStates.accountId, postStates.xPostId],
              set: {
                liked: sql`excluded.liked`,
                bookmarked: sql`excluded.bookmarked`,
                reposted: sql`excluded.reposted`,
                updatedAt: sql`excluded.updated_at`,
                parserVersion: sql`excluded.parser_version`
              },
              setWhere: sql`excluded.updated_at >= ${postStates.updatedAt}`
            })
          }
        },
        Effect.orDie
      )
    })
  )
}
