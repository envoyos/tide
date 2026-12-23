// Each day's results: X's analytics of the account and its posts, the posts' tags, and the account's health.
import { Effect } from "effect"
import { accountDaily, audienceHourly, postAnalytics } from "../../src/modules/analytics/tables.ts"
import { accountHealthDaily } from "../../src/modules/health/tables.ts"
import { postTags } from "../../src/modules/tags/tables.ts"
import { at, DAY, dayOf, type Generator, HOUR, insert, type Owner, type SeedDay, WORDS } from "./Generator.ts"
import type { DayPosts } from "./Posts.ts"

export const seedResults = Effect.fnUntraced(
  function*(owner: Owner, gen: Generator, day: SeedDay, { own }: DayPosts, lastCaptureAt: number) {
    const { userId, accountId, end } = owner
    yield* insert(
      postAnalytics,
      own.flatMap((post) =>
        [2, 6, 24, 48, 96].flatMap((hours) => {
          const ms = post.createdAt.epochMilliseconds + hours * HOUR
          if (ms >= end) return []
          const impressions = Math.floor(hours * (100 + gen.next() * 400))
          return [{
            userId,
            accountId,
            xPostId: post.id,
            capturedAt: at(ms),
            impressions,
            metrics: {
              Impressions: impressions,
              Engagements: Math.floor(impressions * 0.04),
              Likes: Math.floor(impressions * 0.02),
              ProfileVisits: gen.int(0, 20)
            }
          }]
        })
      )
    )
    yield* insert(
      accountDaily,
      ["Likes", "Replies", "Retweets", "Bookmarks", "Follows", "ProfileVisits"].flatMap((metric) =>
        [true, false].map((verified) => ({
          userId,
          accountId,
          day: at(day.start),
          metric,
          verified,
          count: gen.int(0, 300),
          reportedAt: at(end)
        }))
      )
    )
    yield* insert(
      audienceHourly,
      Array.from({ length: 24 }, (_, hour) => ({
        userId,
        accountId,
        hour: at(day.start + hour * HOUR),
        metric: "Likes",
        count: gen.int(0, 50),
        reportedAt: at(end)
      }))
    )
    yield* insert(
      postTags,
      own.map((post) => ({
        userId,
        xPostId: post.id,
        hook: gen.pick(["question", "claim", "story", "number"]),
        format: gen.pick(["oneLiner", "take", "story", "list", "howTo", "question"] as const),
        topics: [gen.pick(WORDS), gen.pick(WORDS)],
        length: post.text.length > 140 ? "long" : "short",
        by: { kind: "model", job: "tagger", model: "bench" } as const,
        taggerVersion: 1,
        taggedAt: at(Math.min(end, post.createdAt.epochMilliseconds + DAY))
      }))
    )
    yield* insert(accountHealthDaily, [{
      userId,
      accountId,
      day: dayOf(day.start),
      reachMedian7d: 1500,
      reachMedian28d: 1400,
      engagementRate7d: 0.04,
      followersDelta7d: 70,
      posts7d: 28,
      replies7d: 84,
      unfollows7d: 8,
      unfollowsWeeklyAvg28d: 8,
      postsLast3d: 12,
      postsToday: 4,
      lastCaptureAt: at(lastCaptureAt),
      flags: [],
      explanation: null,
      computedAt: at(day.start + 23 * HOUR)
    }])
  }
)
