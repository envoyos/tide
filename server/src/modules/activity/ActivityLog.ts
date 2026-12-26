import type { ActivityItem, ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import { BrowsingSession, OpenedLink, ReadPost, SearchDone, VideoWatched } from "@envoyos/tide-domain/activity/Activity"
import { engagedShare, sessionStyle } from "@envoyos/tide-domain/activity/BrowsingSessions"
import type { UserId, XPostId } from "@envoyos/tide-domain/Ids"
import { and, asc, desc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { before, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { posts } from "../posts/tables.ts"
import { type ActivityFailure, type ActivityQuery, activityReads, millis } from "./ActivityReads.ts"
import { activityTimeline } from "./ActivityTimeline.ts"
import { actions, browsingSessions, clicks, searches, videoWatches, views } from "./tables.ts"

/**
 * Posts read for at least this long by default count as lingered on.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const DEFAULT_MIN_DWELL_MS = 2000

/** Sessions are read over this many days when no `since` is given. */
const SESSION_DAYS = 30

/** Ten idle minutes end a session (as the parser cuts them); pieces from consecutive captures closer than this join. */
const SESSION_GAP_MS = 10 * 60_000

/** Posts opened this soon after a search count as opened from it. */
const OPENED_AFTER_SEARCH_MS = 10 * 60_000

// The other views of a post, beside the one a read is at.
const others = alias(views, "others")

const ENGAGING = ["like", "repost", "reply", "quote", "bookmark", "share"]

/**
 * What the user did on X with one of their accounts, newest first: every kind in one timeline, sessions (pieces of a
 * session captured in separate uploads joined), posts lingered on, links opened, searches with what they opened, and
 * videos. Another user's account is `NotFound`.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class ActivityLog extends Context.Service<ActivityLog, {
  readonly timeline: (
    userId: UserId,
    query: ActivityQuery & { readonly kinds?: ReadonlyArray<ActivityKind> | undefined }
  ) => Effect.Effect<Page<ActivityItem>, ActivityFailure>
  readonly sessions: (userId: UserId, query: ActivityQuery) => Effect.Effect<Page<BrowsingSession>, ActivityFailure>
  readonly reading: (
    userId: UserId,
    query: ActivityQuery & { readonly minDwell?: number | undefined }
  ) => Effect.Effect<Page<ReadPost>, ActivityFailure>
  readonly links: (userId: UserId, query: ActivityQuery) => Effect.Effect<Page<OpenedLink>, ActivityFailure>
  readonly searches: (userId: UserId, query: ActivityQuery) => Effect.Effect<Page<SearchDone>, ActivityFailure>
  readonly videos: (userId: UserId, query: ActivityQuery) => Effect.Effect<Page<VideoWatched>, ActivityFailure>
}>()("@envoyos/tide-server/ActivityLog") {
  static readonly layer = Layer.effect(
    ActivityLog,
    Effect.gen(function*() {
      const db = yield* Database
      const { cardsOf, start } = yield* activityReads
      const timeline = yield* activityTimeline

      const sessions = Effect.fn("ActivityLog.sessions")(function*(userId: UserId, query: ActivityQuery) {
        const { account, cursor, owner, size } = yield* start(userId, query)
        const since = query.since ?? DateTime.subtractDuration(yield* DateTime.now, Duration.days(SESSION_DAYS))
        const scope = and(
          eq(browsingSessions.userId, owner),
          eq(browsingSessions.accountId, account),
          gte(browsingSessions.endedAt, since),
          cursor === undefined ? undefined : lt(browsingSessions.startedAt, DateTime.makeUnsafe(cursor.at))
        )
        // The extension uploads every half minute, so one session arrives in many captures: a piece that starts
        // within a session's gap of every earlier piece's end continues their session. A session starts at its first
        // piece, so the pieces before the cursor hold every session before it whole.
        const { rows } = yield* db.execute<{
          started_at: Date | string
          ended_at: Date | string
          pages: number
          read: number
          engaged: number
        }>(sql`with pieces as (
            select ${browsingSessions.startedAt} as started_at, ${browsingSessions.endedAt} as ended_at,
              ${browsingSessions.pages} as pages, ${browsingSessions.read} as read, ${browsingSessions.engaged} as engaged,
              max(${browsingSessions.endedAt}) over (
                order by ${browsingSessions.startedAt} rows between unbounded preceding and 1 preceding
              ) as earlier_end
            from ${browsingSessions}
            where ${scope}
          ), numbered as (
            select *, count(*) filter (
              where earlier_end is null or started_at - earlier_end > ${SESSION_GAP_MS} * interval '1 millisecond'
            ) over (order by started_at rows unbounded preceding) as session
            from pieces
          )
          select min(started_at) as started_at, max(ended_at) as ended_at, sum(pages)::int as pages,
            sum(read)::int as read, sum(engaged)::int as engaged
          from numbered group by session order by started_at desc limit ${size + 1}`).pipe(Effect.orDie)
        const newest = rows.map((row) => ({
          start: millis(row.started_at),
          end: millis(row.ended_at),
          pages: row.pages,
          read: row.read,
          engaged: row.engaged
        }))

        return pageOf(
          newest,
          size,
          (session) => ({ at: session.start, key: "" }),
          (page) =>
            page.map((session) =>
              new BrowsingSession({
                startedAt: DateTime.makeUnsafe(session.start),
                endedAt: DateTime.makeUnsafe(session.end),
                pages: session.pages,
                read: session.read,
                engaged: session.engaged,
                style: sessionStyle(session),
                engagedShare: engagedShare(session)
              })
            )
        )
      })

      // Only posts the library holds: a page is never emptied of posts tide can't show.
      const reading = Effect.fn("ActivityLog.reading")(function*(
        userId: UserId,
        query: ActivityQuery & { readonly minDwell?: number | undefined }
      ) {
        const { account, cursor, owner, size } = yield* start(userId, query)
        const inScope = (table: typeof views | typeof others) =>
          and(
            eq(table.userId, owner),
            eq(table.accountId, account),
            query.since === undefined ? undefined : gte(table.at, query.since)
          )
        // A post is read last at its latest view: walking views newest first and keeping each post's latest one
        // yields posts in the page's order, so a page reads only the views it needs instead of totalling them all.
        const { rows } = yield* db.execute<{
          x_post_id: XPostId
          dwell_ms: number
          views: number
          last_read_at: Date | string
        }>(
          sql`select ${views.xPostId} as x_post_id, total.dwell_ms::int as dwell_ms, total.views, ${views.at} as last_read_at
          from ${views}
          join ${posts} on ${posts.userId} = ${views.userId} and ${posts.xPostId} = ${views.xPostId}
          cross join lateral (
            select sum(${others.dwellMs}) as dwell_ms, count(*)::int as views from ${views} ${others}
            where ${inScope(others)} and ${others.xPostId} = ${views.xPostId}
          ) as total
          where ${
            and(
              inScope(views),
              before(views.at, views.xPostId, cursor),
              sql`not exists (select from ${views} ${others} where ${others.userId} = ${views.userId}
              and ${others.accountId} = ${views.accountId} and ${others.xPostId} = ${views.xPostId}
              and (${others.at}, ${others.captureId}, ${others.record}) > (${views.at}, ${views.captureId}, ${views.record}))`,
              gte(sql`total.dwell_ms`, query.minDwell ?? DEFAULT_MIN_DWELL_MS)
            )
          }
          order by ${views.at} desc, ${views.xPostId} desc limit ${size + 1}`
        ).pipe(Effect.orDie)

        const ids = rows.map((row) => row.x_post_id)
        const found = yield* cardsOf(userId, ids)
        const engaged = new Set(
          ids.length === 0 ? [] : (yield* db.selectDistinct({ id: actions.xPostId }).from(actions).where(and(
            eq(actions.userId, owner),
            eq(actions.accountId, account),
            inArray(actions.xPostId, ids),
            inArray(actions.kind, ENGAGING)
          )).pipe(Effect.orDie)).map((row) => row.id)
        )

        return pageOf(
          rows,
          size,
          (row) => ({ at: millis(row.last_read_at), key: row.x_post_id }),
          (page) =>
            page.flatMap((row) => {
              const card = found.get(row.x_post_id)
              return card === undefined ? [] : [
                new ReadPost({
                  card,
                  dwellMs: row.dwell_ms,
                  views: row.views,
                  lastReadAt: DateTime.makeUnsafe(row.last_read_at),
                  engaged: engaged.has(row.x_post_id)
                })
              ]
            })
        )
      })

      const links = Effect.fn("ActivityLog.links")(function*(userId: UserId, query: ActivityQuery) {
        const { account, cursor, owner, size } = yield* start(userId, query)
        const key = sql<string>`${clicks.captureId}::text || ':' || ${clicks.record}`
        const rows = yield* db.select({ at: clicks.at, key, href: clicks.href, xPostId: clicks.xPostId }).from(clicks)
          .where(
            and(
              eq(clicks.userId, owner),
              eq(clicks.accountId, account),
              eq(clicks.kind, "externalLink"),
              query.since === undefined ? undefined : gte(clicks.at, query.since),
              before(clicks.at, key, cursor)
            )
          ).orderBy(desc(clicks.at), desc(key)).limit(size + 1).pipe(Effect.orDie)
        const posts = yield* cardsOf(userId, rows.map((row) => row.xPostId))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.key }),
          (page) =>
            page.map((row) => {
              const card = row.xPostId === null ? null : posts.get(row.xPostId) ?? null
              return new OpenedLink({ href: row.href ?? "", at: row.at, post: card, linkCard: card?.post.card ?? null })
            })
        )
      })

      const searchesOf = Effect.fn("ActivityLog.searches")(function*(userId: UserId, query: ActivityQuery) {
        const { account, cursor, owner, size } = yield* start(userId, query)
        const key = sql<string>`${searches.captureId}::text || ':' || ${searches.record}`
        const rows = yield* db.select({ at: searches.at, key, query: searches.query, product: searches.product }).from(
          searches
        ).where(and(
          eq(searches.userId, owner),
          eq(searches.accountId, account),
          query.since === undefined ? undefined : gte(searches.at, query.since),
          before(searches.at, key, cursor)
        )).orderBy(desc(searches.at), desc(key)).limit(size + 1).pipe(Effect.orDie)

        const page = rows.slice(0, size)
        const first = page[page.length - 1]?.at
        const last = page[0]?.at
        const opened = first === undefined || last === undefined ? [] : yield* db.select({
          at: clicks.at,
          xPostId: clicks.xPostId
        }).from(clicks).where(and(
          eq(clicks.userId, owner),
          eq(clicks.accountId, account),
          eq(clicks.kind, "openPost"),
          gte(clicks.at, first),
          lte(clicks.at, DateTime.addDuration(last, Duration.millis(OPENED_AFTER_SEARCH_MS)))
        )).orderBy(asc(clicks.at)).pipe(Effect.orDie)
        const posts = yield* cardsOf(userId, opened.map((click) => click.xPostId))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.key }),
          (page) =>
            page.map((row) =>
              new SearchDone({
                query: row.query,
                product: row.product,
                at: row.at,
                opened: opened.flatMap((click) => {
                  const after = click.at.epochMilliseconds - row.at.epochMilliseconds
                  const card = click.xPostId === null ? undefined : posts.get(click.xPostId)
                  return after >= 0 && after <= OPENED_AFTER_SEARCH_MS && card !== undefined ? [card] : []
                })
              })
            )
        )
      })

      const videos = Effect.fn("ActivityLog.videos")(function*(userId: UserId, query: ActivityQuery) {
        const { account, cursor, owner, size } = yield* start(userId, query)
        const key = sql<string>`${videoWatches.captureId}::text || ':' || ${videoWatches.xPostId}`
        const rows = yield* db.select({
          at: videoWatches.at,
          key,
          xPostId: videoWatches.xPostId,
          plays: videoWatches.plays,
          furthestS: videoWatches.furthestS,
          durationS: videoWatches.durationS,
          ended: videoWatches.ended
        }).from(videoWatches).where(and(
          eq(videoWatches.userId, owner),
          eq(videoWatches.accountId, account),
          query.since === undefined ? undefined : gte(videoWatches.at, query.since),
          before(videoWatches.at, key, cursor)
        )).orderBy(desc(videoWatches.at), desc(key)).limit(size + 1).pipe(Effect.orDie)
        const posts = yield* cardsOf(userId, rows.map((row) => row.xPostId))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.key }),
          (page) =>
            page.map(({ key: _key, xPostId, ...watch }) =>
              new VideoWatched({ ...watch, post: posts.get(xPostId) ?? null })
            )
        )
      })

      return ActivityLog.of({ timeline, sessions, reading, links, searches: searchesOf, videos })
    })
  )
}
