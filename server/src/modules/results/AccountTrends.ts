import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { bestTimesOf } from "@envoyos/tide-domain/results/BestTimes"
import { Audience, Growth } from "@envoyos/tide-domain/results/Results"
import { partsOf } from "@envoyos/tide-domain/time/LocalClock"
import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { accountDaily, audienceBreakdown, audienceHourly, postAnalytics, videoDaily } from "../analytics/tables.ts"
import { peopleSnapshots } from "../people/tables.ts"
import { PostCards } from "../posts/PostCards.ts"
import { posts } from "../posts/tables.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { ownId, windowStart } from "./OwnResults.ts"

const DEFAULT_DAYS = { audience: 28, growth: 90 }
/** The posts that brought the most follows, at most. */
const MARKERS = 5
/** The best hours to post: three, at least three hours apart. */
const BEST_TIMES = { count: 3, gapHours: 3 }
/** X's audience heatmap counts likes by hour; its breakdowns are read by impressions ("Displayed"). */
const HEATMAP_METRIC = "Likes"
const BREAKDOWN_METRIC = "Displayed"

/**
 * How an account's audience and following move: when its audience is active and who it is, and its followers and daily
 * counts with the posts that brought the most follows; `Results`' `audience` and `growth`.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const accountTrends = Effect.gen(function*() {
  const db = yield* Database
  const accounts = yield* Accounts
  const cards = yield* PostCards
  const settings = yield* UserSettings

  const audience = Effect.fn("Results.audience")(function*(
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) {
    yield* accounts.get(userId, query.account)
    const account = query.account
    const since = yield* windowStart(query.days ?? DEFAULT_DAYS.audience)
    const { timeZone } = yield* settings.get(userId)

    const hourly = yield* db.select().from(audienceHourly).where(and(
      eq(audienceHourly.userId, userId),
      eq(audienceHourly.accountId, account),
      eq(audienceHourly.metric, HEATMAP_METRIC),
      gte(audienceHourly.hour, since)
    )).pipe(Effect.orDie)
    // Each hour of the week's average over the times it was seen.
    const slots = new Map<string, { weekday: number; hour: number; total: number; seen: number }>()
    for (const row of hourly) {
      const parts = partsOf(row.hour, timeZone)
      const key = `${parts.weekDay}:${parts.hour}`
      const slot = slots.get(key) ?? { weekday: parts.weekDay, hour: parts.hour, total: 0, seen: 0 }
      slot.total += row.count
      slot.seen += 1
      slots.set(key, slot)
    }
    const heatmap = [...slots.values()].map(({ hour, seen, total, weekday }) => ({
      weekday,
      hour,
      activity: total / seen
    }))
      .sort((a, b) => a.weekday - b.weekday || a.hour - b.hour)

    const { dimension, metric, value } = audienceBreakdown
    const breakdown = yield* db.select({
      dimension,
      metric,
      value,
      count: sql<number>`sum(${audienceBreakdown.count})`.mapWith(Number)
    })
      .from(audienceBreakdown).where(and(
        eq(audienceBreakdown.userId, userId),
        eq(audienceBreakdown.accountId, account),
        inArray(metric, [BREAKDOWN_METRIC, "Fav", "Share", "Bookmark", "Follow", "Reply", "Retweet", "ProfilePic"]),
        gte(audienceBreakdown.day, since)
      )).groupBy(dimension, metric, value).pipe(Effect.orDie)
    const parts = breakdown.filter((row) => row.metric === BREAKDOWN_METRIC).map(({ dimension, value, count }) => ({
      dimension,
      value,
      count
    }))

    return new Audience({
      timeZone,
      heatmap,
      bestTimes: bestTimesOf(heatmap, BEST_TIMES),
      byMetric: breakdown.filter((row) => row.metric !== BREAKDOWN_METRIC),
      breakdown: parts.sort((a, b) => a.dimension.localeCompare(b.dimension) || b.count - a.count)
    })
  })

  const growth = Effect.fn("Results.growth")(function*(
    userId: UserId,
    query: { readonly account: AccountId; readonly days?: number | undefined }
  ) {
    const account = yield* accounts.get(userId, query.account)
    const me = ownId(account)
    if (me === null) return new Growth({ followers: [], markers: [] })
    const since = yield* windowStart(query.days ?? DEFAULT_DAYS.growth)

    const id = query.account
    const activity = yield* db.select({
      day: accountDaily.day,
      metric: accountDaily.metric,
      count: accountDaily.count
    })
      .from(accountDaily).where(and(
        eq(accountDaily.userId, userId),
        eq(accountDaily.accountId, id),
        gte(accountDaily.day, since)
      )).pipe(Effect.orDie)
    const playback = yield* db.select({ day: videoDaily.day, metric: videoDaily.metric, count: videoDaily.count })
      .from(videoDaily).where(and(
        eq(videoDaily.userId, userId),
        eq(videoDaily.accountId, id),
        gte(videoDaily.day, since)
      )).pipe(Effect.orDie)
    // The overview splits each day's counts by verified status. The video series has its own metric names.
    const daily = new Map<number, { day: DateTime.Utc; metrics: Record<string, number> }>()
    for (const { count, day, metric } of [...activity, ...playback]) {
      const row = daily.get(day.epochMilliseconds) ??
        { day, metrics: Object.create(null) as Record<string, number> }
      row.metrics[metric] = (row.metrics[metric] ?? 0) + count
      daily.set(day.epochMilliseconds, row)
    }

    const snapshots = yield* db.select({ at: peopleSnapshots.capturedAt, followers: peopleSnapshots.followers })
      .from(
        peopleSnapshots
      ).where(and(
        eq(peopleSnapshots.userId, userId),
        eq(peopleSnapshots.xUserId, me),
        gte(peopleSnapshots.capturedAt, since)
      )).orderBy(asc(peopleSnapshots.capturedAt)).pipe(Effect.orDie)
    // A day's count is the last one seen that day (UTC).
    const days = new Map<string, { day: DateTime.Utc; followers: number }>()
    for (const snapshot of snapshots) {
      const day = DateTime.startOf(snapshot.at, "day")
      days.set(DateTime.formatIso(day), { day, followers: snapshot.followers })
    }

    // The own posts that brought the most follows, by their latest analytics: only those leave the database.
    const latest = db.select({
      impressions: postAnalytics.impressions,
      follows: sql<number>`coalesce((${postAnalytics.metrics}->>'Follows')::float8, 0)`.as("follows")
    }).from(postAnalytics).where(and(
      eq(postAnalytics.userId, userId),
      eq(postAnalytics.accountId, account.id),
      eq(postAnalytics.xPostId, posts.xPostId)
    )).orderBy(desc(postAnalytics.capturedAt)).limit(1).as("latest")
    const ranked = yield* db.select({ id: posts.xPostId, follows: latest.follows, impressions: latest.impressions })
      .from(posts).innerJoinLateral(latest, sql`true`).where(and(
        eq(posts.userId, userId),
        eq(posts.authorXUserId, me),
        isNull(posts.deletedAt),
        gte(posts.createdAt, since),
        sql`${latest.follows} <> 0`
      )).orderBy(desc(latest.follows), desc(posts.createdAt)).limit(MARKERS).pipe(Effect.orDie)
    const found = yield* cards.cards(userId, ranked.map((marker) => marker.id))

    return new Growth({
      daily: [...daily.values()].sort((a, b) => a.day.epochMilliseconds - b.day.epochMilliseconds),
      followers: [...days.values()],
      markers: ranked.flatMap(({ follows, id, impressions }) => {
        const card = found.get(id)
        return card === undefined ? [] : [{ card, follows, impressions }]
      })
    })
  })

  return { audience, growth } as const
})
