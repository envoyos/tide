import { type InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XPostId } from "@envoyos/tide-domain/Ids"
import {
  FeedEntry,
  MetricSnapshot,
  type PostCard,
  PostDetail,
  SavedPost,
  Sighting,
  Thread,
  TrendingPost
} from "@envoyos/tide-domain/library/PostCard"
import { growthOf, type MetricPoint, MIN_GROWTH_MINUTES } from "@envoyos/tide-domain/posts/Growth"
import type { Surface } from "@envoyos/tide-domain/x/Surface"
import { and, asc, desc, eq, gte, inArray, or, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { PostCards } from "../posts/PostCards.ts"
import { postMetrics, posts, postStates, sightings } from "../posts/tables.ts"
import { librarySearch, type PostSearch } from "./LibrarySearch.ts"

/** Trending reads this many days by default, and answers at most this many posts. */
const TRENDING_DAYS = 1
const TRENDING_POSTS = 20

/** A thread shows at most this many posts. */
const THREAD_POSTS = 200

/**
 * The post library: every post the user's accounts saw, searched with filters (ranked by relevance when there are
 * words to match, newest first otherwise), each in full with its history, its thread, a feed as served, the posts
 * growing fastest, and the posts the user keeps: bookmarked on X, or remembered in memory.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Library extends Context.Service<Library, {
  readonly search: (userId: UserId, search: PostSearch) => Effect.Effect<Page<PostCard>, NotFound | InvalidRequest>
  readonly get: (userId: UserId, xPostId: XPostId) => Effect.Effect<PostDetail, NotFound>
  readonly thread: (userId: UserId, xPostId: XPostId) => Effect.Effect<Thread, NotFound>
  readonly feed: (userId: UserId, query: {
    readonly account: AccountId
    readonly surface?: Surface | undefined
    readonly since?: DateTime.Utc | undefined
    readonly pageSize?: number | undefined
    readonly pageToken?: string | undefined
  }) => Effect.Effect<Page<FeedEntry>, NotFound | InvalidRequest>
  readonly trending: (
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) => Effect.Effect<ReadonlyArray<TrendingPost>, NotFound>
  /** Posts bookmarked on any account and posts with active memory, the latest kept or remembered first. */
  readonly saved: (userId: UserId, query: {
    readonly pageSize?: number | undefined
    readonly pageToken?: string | undefined
  }) => Effect.Effect<Page<SavedPost>, InvalidRequest>
}>()("@envoyos/tide-server/Library") {
  static readonly layer = Layer.effect(
    Library,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const cards = yield* PostCards
      const memory = yield* MemoryReads
      const search = yield* librarySearch

      const cardOf = Effect.fnUntraced(function*(userId: UserId, xPostId: XPostId) {
        const card = (yield* cards.cards(userId, [xPostId])).get(xPostId)
        if (card === undefined) return yield* new NotFound({ resource: "post", id: xPostId })
        return card
      })

      const get = Effect.fn("Library.get")(function*(userId: UserId, xPostId: XPostId) {
        const card = yield* cardOf(userId, xPostId)
        const onPost = <T extends typeof postMetrics | typeof sightings | typeof postStates>(table: T) =>
          and(eq(table.userId, userId), eq(table.xPostId, xPostId))

        const metrics = yield* db.select().from(postMetrics).where(onPost(postMetrics)).orderBy(
          asc(postMetrics.capturedAt)
        )
          .pipe(Effect.orDie)
        const served = yield* db.select().from(sightings).where(onPost(sightings)).orderBy(desc(sightings.servedAt))
          .pipe(Effect.orDie)
        const states = yield* db.select().from(postStates).where(onPost(postStates)).pipe(Effect.orDie)
        const points = metrics.map((row): MetricPoint => ({ ...row, at: row.capturedAt.epochMilliseconds }))
        const first = points[0]
        const last = points[points.length - 1]

        return new PostDetail({
          card,
          metrics: metrics.map(({ capturedAt, ...counts }) => new MetricSnapshot({ at: capturedAt, ...counts })),
          sightings: served.map((row) =>
            new Sighting({
              accountId: row.accountId,
              surface: row.surface as Surface,
              position: row.position,
              promoted: row.promoted,
              socialContext: row.socialContext,
              at: row.servedAt
            })
          ),
          states: states.map((row) => ({
            accountId: row.accountId,
            liked: row.liked,
            bookmarked: row.bookmarked,
            reposted: row.reposted
          })),
          growth: first === undefined || last === undefined ? null : growthOf(first, last) ?? null
        })
      })

      const thread = Effect.fn("Library.thread")(function*(userId: UserId, xPostId: XPostId) {
        const card = yield* cardOf(userId, xPostId)
        const conversation = card.post.conversationId ?? card.post.id
        const rows = yield* db.select({ id: posts.xPostId }).from(posts).where(and(
          eq(posts.userId, userId),
          or(eq(posts.xPostId, conversation), sql`${posts.post}->>'conversationId' = ${conversation}`)
        )).orderBy(asc(posts.createdAt)).limit(THREAD_POSTS).pipe(Effect.orDie)
        const found = yield* cards.cards(userId, rows.map((row) => row.id))
        const thread = rows.flatMap((row) => found.get(row.id) ?? [])
        const authors = new Map(thread.flatMap((post) => post.author === null ? [] : [[post.author.id, post.author]]))
        const mine = yield* accounts.list(userId)

        return new Thread({
          conversationId: conversation,
          posts: thread,
          participants: [...authors.values()],
          accounts: mine.flatMap((account) =>
            account.xUserId !== null && authors.has(account.xUserId) ? [account.id] : []
          )
        })
      })

      const feed = Effect.fn("Library.feed")(function*(userId: UserId, query: {
        readonly account: AccountId
        readonly surface?: Surface | undefined
        readonly since?: DateTime.Utc | undefined
        readonly pageSize?: number | undefined
        readonly pageToken?: string | undefined
      }) {
        yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const key = sql<
          string
        >`${sightings.captureId}::text || ':' || lpad(${sightings.record}::text, 6, '0') || ':' || ${sightings.xPostId}`
        const rows = yield* db.select({
          at: sightings.servedAt,
          key,
          xPostId: sightings.xPostId,
          surface: sightings.surface,
          position: sightings.position,
          promoted: sightings.promoted,
          socialContext: sightings.socialContext
        }).from(sightings).where(and(
          eq(sightings.userId, userId),
          eq(sightings.accountId, query.account),
          query.surface === undefined ? undefined : eq(sightings.surface, query.surface),
          query.since === undefined ? undefined : gte(sightings.servedAt, query.since),
          before(sightings.servedAt, key, cursor)
        )).orderBy(desc(sightings.servedAt), desc(key)).limit(size + 1).pipe(Effect.orDie)
        const found = yield* cards.cards(userId, rows.map((row) => row.xPostId))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.key }),
          (page) =>
            page.flatMap((row) => {
              const card = found.get(row.xPostId)
              return card === undefined ? [] : [
                new FeedEntry({
                  card,
                  surface: row.surface as Surface,
                  position: row.position,
                  promoted: row.promoted,
                  socialContext: row.socialContext,
                  at: row.at
                })
              ]
            })
        )
      })

      const trending = Effect.fn("Library.trending")(function*(
        userId: UserId,
        query: { readonly account: AccountId; readonly days?: number | undefined }
      ) {
        yield* accounts.get(userId, query.account)
        const since = DateTime.subtractDuration(yield* DateTime.now, Duration.days(query.days ?? TRENDING_DAYS))
        const served = db.selectDistinct({ id: sightings.xPostId }).from(sightings).where(and(
          eq(sightings.userId, userId),
          eq(sightings.accountId, query.account),
          gte(sightings.servedAt, since)
        ))
        // Each post's first and last counts in the window, in one hashed pass: arrays compare element by element and
        // lead with the time (unique per post), so `min` is the first point and `max` the last.
        const point =
          sql`array[date_part('epoch', ${postMetrics.capturedAt}), ${postMetrics.views}, ${postMetrics.likes},
          ${postMetrics.replies}, ${postMetrics.reposts}, ${postMetrics.quotes}, ${postMetrics.bookmarks}]::float8[]`
        const span = db.select({
          xPostId: postMetrics.xPostId,
          firstAt: sql`min(${postMetrics.capturedAt})`.mapWith(postMetrics.capturedAt).as("first_at"),
          lastAt: sql`max(${postMetrics.capturedAt})`.mapWith(postMetrics.capturedAt).as("last_at"),
          first: sql<ReadonlyArray<number | null>>`min(${point})`.as("first"),
          last: sql<ReadonlyArray<number | null>>`max(${point})`.as("last")
        }).from(postMetrics).where(and(
          eq(postMetrics.userId, userId),
          gte(postMetrics.capturedAt, since),
          inArray(postMetrics.xPostId, served)
        )).groupBy(postMetrics.xPostId).having(sql`count(*) >= 2`).as("span")
        // Ranked in the database by the same rates `growthOf` gives (views an hour, then engagements an hour), so only the
        // top posts come back.
        const hours = sql`(extract(epoch from ${span.lastAt} - ${span.firstAt}) / 3600)`
        const engagements = (at: typeof span.first | typeof span.last) =>
          sql`(${at}[3] + ${at}[4] + ${at}[5] + ${at}[6] + ${at}[7])`
        const rows = yield* db.select().from(span).where(sql`${hours} * 60 >= ${MIN_GROWTH_MINUTES}`).orderBy(
          sql`(${span.last}[2] - ${span.first}[2]) / ${hours} desc nulls last`,
          sql`(${engagements(span.last)} - ${engagements(span.first)}) / ${hours} desc`
        ).limit(TRENDING_POSTS).pipe(Effect.orDie)
        const pointOf = (at: DateTime.Utc, counts: ReadonlyArray<number | null>): MetricPoint => ({
          at: at.epochMilliseconds,
          views: counts[1] ?? null,
          likes: counts[2] ?? 0,
          replies: counts[3] ?? 0,
          reposts: counts[4] ?? 0,
          quotes: counts[5] ?? 0,
          bookmarks: counts[6] ?? 0
        })
        const growing = rows.flatMap((row) => {
          const growth = growthOf(pointOf(row.firstAt, row.first), pointOf(row.lastAt, row.last))
          return growth === undefined ? [] : [{ id: row.xPostId, growth }]
        })
        const found = yield* cards.cards(userId, growing.map((post) => post.id))

        return growing.flatMap(({ growth, id }) => {
          const card = found.get(id)
          return card === undefined ? [] : [new TrendingPost({ card, growth })]
        })
      })

      const saved = Effect.fn("Library.saved")(function*(userId: UserId, query: {
        readonly pageSize?: number | undefined
        readonly pageToken?: string | undefined
      }) {
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE

        const remembered = yield* memory.postsRemembered(userId)
        const bookmarks = yield* db.select({
          xPostId: postStates.xPostId,
          accountId: postStates.accountId,
          updatedAt: postStates.updatedAt
        }).from(postStates).where(and(eq(postStates.userId, userId), eq(postStates.bookmarked, true))).pipe(
          Effect.orDie
        )

        // Kept posts, the latest first: by their newest memory or their bookmark, whichever is later.
        const kept = new Map<XPostId, { at: number; bookmarkedBy: Array<AccountId>; remembered: number }>()
        for (const [xPostId, entry] of remembered) {
          kept.set(xPostId, { at: entry.updatedAt.epochMilliseconds, bookmarkedBy: [], remembered: entry.count })
        }
        for (const row of bookmarks) {
          const entry = kept.get(row.xPostId) ?? { at: 0, bookmarkedBy: [], remembered: 0 }
          entry.at = Math.max(entry.at, row.updatedAt.epochMilliseconds)
          entry.bookmarkedBy.push(row.accountId)
          kept.set(row.xPostId, entry)
        }
        const ordered = [...kept].map(([id, entry]) => ({ id, ...entry })).sort((a, b) =>
          b.at - a.at || (a.id < b.id ? 1 : -1)
        ).filter((entry) =>
          cursor === undefined || entry.at < cursor.at || (entry.at === cursor.at && entry.id < cursor.key)
        )
        const found = yield* cards.cards(userId, ordered.slice(0, size).map((entry) => entry.id))

        return pageOf(ordered, size, (entry) => ({ at: entry.at, key: entry.id }), (page) =>
          page.flatMap((entry) => {
            const card = found.get(entry.id)
            return card === undefined
              ? []
              : [new SavedPost({ card, bookmarkedBy: entry.bookmarkedBy, remembered: entry.remembered })]
          }))
      })

      return Library.of({ search, get, thread, feed, trending, saved })
    })
  )
}
