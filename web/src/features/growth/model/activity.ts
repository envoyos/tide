/**
 * X's daily analytics series, summed across accounts into one row per UTC day.
 * @stability unstable
 * @since 0.0.1
 */
import type { Growth } from "@envoyos/tide-domain/results/Results"

const DAY = 86_400_000

/**
 * X's daily analytics series names, with the label each shows under. Their order is the picker's order.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const METRICS = {
  Displayed: "Impressions",
  Fav: "Likes",
  Reply: "Replies",
  Retweet: "Reposts",
  Bookmark: "Bookmarks",
  Share: "Shares",
  Follow: "New follows",
  Unfollow: "Unfollows",
  ProfilePic: "Profile clicks",
  QuoteTweet: "Quotes",
  TweetCreate: "Posts created",
  ReplyCreate: "Replies sent",
  VideoView: "Video views",
  PlaybackStart: "Video starts",
  PlaybackComplete: "Completions"
} as const

/**
 * The name of one of X's daily analytics series.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ActivityMetric = keyof typeof METRICS

/**
 * Sums the accounts' daily series into one row per UTC day, for the `days` days up to `now` (epoch milliseconds),
 * oldest first. Each row counts how many accounts reported each series, so a missing day stays distinct from a
 * reported zero.
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export function activityOf(accounts: ReadonlyArray<Growth>, days: number, now: number) {
  const first = Math.floor(now / DAY) * DAY - (days - 1) * DAY
  const rows = Array.from({ length: days }, (_, index) => ({
    day: first + index * DAY,
    coverage: new Map<string, number>(),
    accountCount: accounts.length,
    metrics: new Map<string, number>()
  }))
  for (const account of accounts) {
    for (const point of account.daily ?? []) {
      const row = rows[Math.floor((point.day.epochMilliseconds - first) / DAY)]
      if (!row) continue

      for (const [name, value] of Object.entries(point.metrics)) {
        row.coverage.set(name, (row.coverage.get(name) ?? 0) + 1)
        row.metrics.set(name, (row.metrics.get(name) ?? 0) + value)
      }
    }
  }

  return rows
}
