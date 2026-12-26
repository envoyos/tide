import { type InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XPostId } from "@envoyos/tide-domain/Ids"
import { MetricSnapshot } from "@envoyos/tide-domain/library/PostCard"
import { patternsOf, type PostOutcome } from "@envoyos/tide-domain/results/Patterns"
import {
  AnalyticsPoint,
  type Audience,
  CHECKPOINT_DELAY_MS,
  type Growth,
  Patterns,
  PostResult,
  PostStory
} from "@envoyos/tide-domain/results/Results"
import { PostTags } from "@envoyos/tide-domain/tags/Tags"
import { partsOf } from "@envoyos/tide-domain/time/LocalClock"
import type { XCounts } from "@envoyos/tide-domain/x/XPost"
import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { postAnalytics } from "../analytics/tables.ts"
import { interactions } from "../engagement/tables.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { PostCards } from "../posts/PostCards.ts"
import { postMetrics, posts } from "../posts/tables.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { postTags } from "../tags/tables.ts"
import { Topics } from "../topics/Topics.ts"
import { accountTrends } from "./AccountTrends.ts"
import { ownId, windowStart } from "./OwnResults.ts"

const DEFAULT_DAYS = 90
const HOUR = 3_600_000

/** What a post's format is read from. */
interface Shape {
  readonly article: boolean
  readonly poll: boolean
  readonly mediaKinds: ReadonlyArray<string>
  /** A card or a link in the text. */
  readonly linked: boolean
}

const formatOf = (post: Shape): PostOutcome["format"] => {
  if (post.article) return "article"
  if (post.poll) return "poll"
  if (post.mediaKinds.some((kind) => kind !== "photo")) return "video"
  if (post.mediaKinds.length > 0) return "image"
  if (post.linked) return "link"
  return "text"
}

const sumOf = (counts: XCounts) => counts.likes + counts.replies + counts.reposts + counts.quotes + counts.bookmarks

/**
 * How one of the user's accounts' own posts did, from X's analytics pages and the posts' counts: its posts with 24 and
 * 72 hour checkpoints, a post's story, patterns against its median, its audience and its follower growth. An account
 * not verified (or never seen) has no posts of its own yet: it answers empty.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Results extends Context.Service<Results, {
  readonly posts: (userId: UserId, query: {
    readonly account: AccountId
    readonly since?: DateTime.Utc | undefined
    readonly pageSize?: number | undefined
    readonly pageToken?: string | undefined
  }) => Effect.Effect<Page<PostResult>, NotFound | InvalidRequest>
  /** One of the user's own posts (by any of their verified accounts) in full. */
  readonly post: (userId: UserId, xPostId: XPostId) => Effect.Effect<PostStory, NotFound>
  readonly patterns: (
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) => Effect.Effect<Patterns, NotFound>
  readonly audience: (
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) => Effect.Effect<Audience, NotFound>
  readonly growth: (
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) => Effect.Effect<Growth, NotFound>
}>()("@envoyos/tide-server/Results") {
  static readonly layer = Layer.effect(
    Results,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const memory = yield* MemoryReads
      const cards = yield* PostCards
      const topics = yield* Topics
      const settings = yield* UserSettings
      const { audience, growth } = yield* accountTrends

      const analyticsOf = Effect.fnUntraced(function*(userId: UserId, account: AccountId, ids: ReadonlyArray<XPostId>) {
        if (ids.length === 0) return new Map<XPostId, Array<AnalyticsPoint>>()
        const rows = yield* db.select().from(postAnalytics).where(and(
          eq(postAnalytics.userId, userId),
          eq(postAnalytics.accountId, account),
          inArray(postAnalytics.xPostId, [...ids])
        )).orderBy(asc(postAnalytics.capturedAt)).pipe(Effect.orDie)
        const byPost = new Map<XPostId, Array<AnalyticsPoint>>()
        for (const row of rows) {
          const points = byPost.get(row.xPostId) ?? []
          points.push(new AnalyticsPoint({ at: row.capturedAt, impressions: row.impressions, metrics: row.metrics }))
          byPost.set(row.xPostId, points)
        }
        return byPost
      })

      const postsOf = Effect.fn("Results.posts")(function*(userId: UserId, query: {
        readonly account: AccountId
        readonly since?: DateTime.Utc | undefined
        readonly pageSize?: number | undefined
        readonly pageToken?: string | undefined
      }) {
        const account = yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const me = ownId(account)
        if (me === null) return { items: [], nextPageToken: null }

        const rows = yield* db.select({ xPostId: posts.xPostId, at: posts.createdAt }).from(posts).where(and(
          eq(posts.userId, userId),
          eq(posts.authorXUserId, me),
          isNull(posts.deletedAt),
          query.since === undefined ? undefined : gte(posts.createdAt, query.since),
          before(posts.createdAt, posts.xPostId, cursor)
        )).orderBy(desc(posts.createdAt), desc(posts.xPostId)).limit(size + 1).pipe(Effect.orDie)
        const ids = rows.slice(0, size).map((row) => row.xPostId)
        const found = yield* cards.cards(userId, ids)
        const analytics = yield* analyticsOf(userId, query.account, ids)

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.xPostId }),
          (page) =>
            page.flatMap((row) => {
              const card = found.get(row.xPostId)
              if (card === undefined) return []
              const points = analytics.get(row.xPostId) ?? []
              const after = (hours: number) =>
                points.find((point) => {
                  const delay = point.at.epochMilliseconds - row.at.epochMilliseconds - hours * HOUR
                  return delay >= 0 && delay <= CHECKPOINT_DELAY_MS
                }) ?? null
              return [
                new PostResult({
                  card,
                  latest: points[points.length - 1] ?? null,
                  after24h: after(24),
                  after72h: after(72)
                })
              ]
            })
        )
      })

      const post = Effect.fn("Results.post")(function*(userId: UserId, xPostId: XPostId) {
        const card = (yield* cards.cards(userId, [xPostId])).get(xPostId)
        const account = card === undefined
          ? undefined
          : (yield* accounts.list(userId)).find((candidate) => ownId(candidate) === card.post.authorId)
        if (card === undefined || account === undefined) return yield* new NotFound({ resource: "post", id: xPostId })

        const metrics = yield* db.select().from(postMetrics).where(
          and(eq(postMetrics.userId, userId), eq(postMetrics.xPostId, xPostId))
        ).orderBy(asc(postMetrics.capturedAt)).pipe(Effect.orDie)
        const engaged = yield* db.select().from(interactions).where(and(
          eq(interactions.userId, userId),
          eq(interactions.accountId, account.id),
          eq(interactions.xPostId, xPostId)
        )).orderBy(desc(interactions.at)).pipe(Effect.orDie)
        const people = yield* cards.people(userId, engaged.map((row) => row.xUserId))
        const [tagged] = yield* db.select().from(postTags).where(
          and(eq(postTags.userId, userId), eq(postTags.xPostId, xPostId))
        ).pipe(Effect.orDie)

        return new PostStory({
          card,
          analytics: (yield* analyticsOf(userId, account.id, [xPostId])).get(xPostId) ?? [],
          metrics: metrics.map(({ capturedAt, ...counts }) => new MetricSnapshot({ at: capturedAt, ...counts })),
          engagers: engaged.flatMap((row) => {
            const person = people.get(row.xUserId)
            return person === undefined ? [] : [{ person, kind: row.kind, at: row.at }]
          }),
          tags: tagged === undefined ? null : new PostTags({
            hook: tagged.hook,
            format: tagged.format,
            topics: [...tagged.topics],
            length: tagged.length,
            byOwner: tagged.by.kind === "owner",
            taggedAt: tagged.taggedAt
          })
        })
      })

      const patterns = Effect.fn("Results.patterns")(function*(
        userId: UserId,
        query: { readonly account: AccountId; readonly days?: number | undefined }
      ) {
        const account = yield* accounts.get(userId, query.account)
        const me = ownId(account)
        if (me === null) return new Patterns(patternsOf([]))
        const { timeZone } = yield* settings.get(userId)
        const { pillars } = yield* memory.brief(userId, account.id)

        // Each own post's latest analytics, one index probe per post; and what patterns read of the post, not all of
        // it: 90 days return hundreds. Reposts aren't the account's writing.
        const latest = db.select({ impressions: postAnalytics.impressions, metrics: postAnalytics.metrics })
          .from(postAnalytics).where(and(
            eq(postAnalytics.userId, userId),
            eq(postAnalytics.accountId, account.id),
            eq(postAnalytics.xPostId, posts.xPostId)
          )).orderBy(desc(postAnalytics.capturedAt)).limit(1).as("latest")
        const own = yield* db.select({
          id: posts.xPostId,
          at: posts.createdAt,
          article: sql<boolean>`${posts.post}->>'article' is not null`,
          poll: sql<boolean>`${posts.post}->>'poll' is not null`,
          mediaKinds: sql<Array<string>>`jsonb_path_query_array(${posts.post}->'media', '$[*].kind')`,
          linked: sql<
            boolean
          >`${posts.post}->>'card' is not null or jsonb_array_length(${posts.post}->'entities'->'urls') > 0`,
          // Code points, as X counts a post's length.
          length: sql<number>`char_length(${posts.post}->>'text')`,
          isReply: sql<boolean>`${posts.post}->>'replyTo' is not null`,
          counts: sql<XCounts>`${posts.post}->'counts'`,
          // Matched in the same read, not a second one over every post's id.
          topics: topics.about(pillars),
          impressions: latest.impressions,
          metrics: latest.metrics
        }).from(posts).leftJoinLateral(latest, sql`true`).where(and(
          eq(posts.userId, userId),
          eq(posts.authorXUserId, me),
          isNull(posts.deletedAt),
          gte(posts.createdAt, yield* windowStart(query.days ?? DEFAULT_DAYS)),
          sql`${posts.post}->>'repostOf' is null`
        )).orderBy(desc(posts.createdAt)).pipe(Effect.orDie)
        // Without analytics, a post's views and counts stand in for them.
        const outcomes = own.map((post): PostOutcome => {
          const parts = partsOf(post.at, timeZone)
          return {
            format: formatOf(post),
            topics: post.topics,
            length: post.length,
            hour: parts.hour,
            weekday: parts.weekDay,
            hasLink: post.linked,
            isReply: post.isReply,
            impressions: post.impressions ?? post.counts.views ?? 0,
            engagements: post.metrics?.["Engagements"] ?? sumOf(post.counts)
          }
        })
        return new Patterns(patternsOf(outcomes))
      })

      return Results.of({ posts: postsOf, post, patterns, audience, growth })
    })
  )
}
