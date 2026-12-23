// What every part of the seed shares: the volumes, the owner and account it writes for, a deterministic generator, and
// bulk inserts.
import { type AccountId, DeviceId, type UserId, type XUserId } from "@envoyos/tide-domain/Ids"
import { Day } from "@envoyos/tide-domain/time/LocalClock"
import type { InferInsertModel } from "drizzle-orm"
import type { PgInsertValue, PgTable } from "drizzle-orm/pg-core"
import { DateTime, Effect } from "effect"
import { Database } from "../../src/platform/db/Database.ts"

/**
 * How much a year holds. An active user browses X about two hours a day with the extension uploading a batch every
 * 30 seconds; each batch serves about 15 posts and keeps about 8 on screen. They follow about 1,200 people and have
 * 4,000 followers, post 4 times and reply 12 times a day, and get about 12 replies, 3 mentions, 1 quote, 60 likes and
 * 40 notifications a day. Two cycles a day write 10 reply, 2 mention-reply and 3 post suggestions.
 */
export const VOLUME = {
  days: 365,
  capturesPerDay: 240,
  sightingsPerCapture: 15,
  viewsPerCapture: 8,
  postsPerDay: 800,
  ownPostsPerDay: 4,
  ownRepliesPerDay: 12,
  repliesToOwnPerDay: 12,
  mentionsPerDay: 3,
  quotesOfOwnPerDay: 1,
  people: 25_000,
  following: 1_200,
  followers: 4_000,
  likesGivenPerDay: 30,
  likesReceivedPerDay: 60,
  notificationsPerDay: 40,
  clicksPerDay: 40,
  searchesPerDay: 4,
  videosPerDay: 6,
  windowsPerDay: 10
} as const

export const DAY = 86_400_000
export const HOUR = 3_600_000
export const DEVICE = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")

export const WORDS = (
  "effect typescript postgres index query plan schema stream fiber layer service runtime build ship release design " +
  "product growth audience thread reply quote launch metrics latency cache queue worker cron batch parser browser " +
  "extension timeline feed signal noise founder startup open source community docs testing types bug fix review " +
  "deploy migration replica vacuum analyze cost budget model prompt agent tool memory context window token"
).split(" ")

/** A row of `T` as Drizzle inserts it. */
export type Insert<T extends PgTable> = InferInsertModel<T>

/** Who the seed writes for, and the year it covers: `end` is an hour ago, `yearStart` a year before it. */
export interface Owner {
  readonly userId: UserId
  readonly accountId: AccountId
  /** The account's X id. */
  readonly me: XUserId
  readonly yearStart: number
  readonly end: number
}

/** One day of the year: its index and when it starts. */
export interface SeedDay {
  readonly index: number
  readonly start: number
}

/** Random values from a fixed seed (mulberry32), so every run writes the same rows. */
export const generator = (seed: number) => {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (low: number, high: number) => low + Math.floor(next() * (high - low + 1))
  const pick = <A>(items: ReadonlyArray<A>): A => items[Math.floor(next() * items.length)]!
  const chance = (p: number) => next() < p
  // Mostly a long tail of terms (each in about 0.1% of posts), so a search is as selective as one on real text.
  const word = () => chance(0.3) ? pick(WORDS) : pick(WORDS) + int(0, 199)
  return {
    next,
    int,
    pick,
    chance,
    words: (count: number) => Array.from({ length: count }, word).join(" "),
    /** A time within `day`. */
    within: (day: SeedDay) => day.start + Math.floor(next() * DAY)
  }
}

export type Generator = ReturnType<typeof generator>

export const at = (ms: number) => DateTime.makeUnsafe(ms)

/** The UTC day of `ms`, the owner's default clock. */
export const dayOf = (ms: number) => Day.make(new Date(ms).toISOString().slice(0, 10))

/** Inserts `rows` into `table` in statements of at most ~30k parameters. */
export const insert = Effect.fnUntraced(function*<T extends PgTable>(table: T, rows: ReadonlyArray<PgInsertValue<T>>) {
  const db = yield* Database
  if (rows.length === 0) return
  const size = Math.max(1, Math.floor(30_000 / Object.keys(rows[0]!).length))
  for (let start = 0; start < rows.length; start += size) {
    yield* db.insert(table).values(rows.slice(start, start + size)).pipe(Effect.orDie)
  }
})
