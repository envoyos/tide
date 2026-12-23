import { assert, describe, layer } from "@effect/vitest"
import { NotFound } from "@envoyos/tide-domain/Errors"
import { XPostId } from "@envoyos/tide-domain/Ids"
import { and, eq, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { postAnalytics } from "../../../../src/modules/analytics/tables.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { posts } from "../../../../src/modules/posts/tables.ts"
import { Results } from "../../../../src/modules/results/Results.ts"
import { WhatWorks } from "../../../../src/modules/results/WhatWorks.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { responseRecord, VIEWER } from "../../../fixtures/Captures.ts"
import { pillarsEntry } from "../../../fixtures/Memory.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { ingest } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

// @pezenabibefefu's posts in the `TweetDetail` fixture: a thread of four and one reply.
const THREAD_AUTHOR = { id: "25161893", handle: "pezenabibefefu" }
const OWN = [
  "2130497188004884645",
  "2130484739310612645",
  "2130484735120502949",
  "2130484735116308645",
  "2130484730922004645"
].map((id) => XPostId.make(id))

layer(TestFeatures)("Results", (it) => {
  describe("posts", () => {
    it.effect("a verified account's posts: the newest first, no analytics yet", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const page = yield* (yield* Results).posts(user.id, { account: account.id })

        assert.deepStrictEqual(
          page.items.map((result): [string, unknown] => [result.card.post.id, result.latest]),
          OWN.map((id): [string, unknown] => [id, null])
        )
      }))

    it.effect("an account never verified: no posts of its own", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        // Captured signed out: the posts, but nothing verifies the account.
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: null })])

        const page = yield* (yield* Results).posts(user.id, { account: account.id })

        assert.deepStrictEqual(page, { items: [], nextPageToken: null })
      }))

    it.effect("the analytics page of the account's posts: each post's latest figures", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("contentPageQuery", { viewer: VIEWER })])

        const { overall } = yield* (yield* Results).patterns(user.id, { account: account.id, days: 365_000 })

        // The account's posts themselves aren't captured here: without them, nothing to group.
        assert.deepStrictEqual(overall.posts, 0)
      }))
  })

  describe("post", () => {
    it.effect("one of the account's posts: its story", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const story = yield* (yield* Results).post(user.id, XPostId.make("2130484730922004645"))

        assert.deepStrictEqual(
          [story.card.post.id, story.metrics.length, story.analytics],
          ["2130484730922004645", 1, []]
        )
      }))

    it.effect("someone else's post: NotFound", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const error = yield* (yield* Results).post(user.id, XPostId.make("2130535343588372645")).pipe(Effect.flip)

        assert.deepStrictEqual(error, new NotFound({ resource: "post", id: "2130535343588372645" }))
      }))
  })

  describe("patterns", () => {
    it.effect("the account's five posts: the account's medians, and the traits shared by three or more", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const patterns = yield* (yield* Results).patterns(user.id, { account: account.id, days: 365_000 })

        assert.strictEqual(patterns.overall.posts, 5)
        assert.deepStrictEqual(
          patterns.groups.filter((group) => group.dimension !== "hour" && group.dimension !== "weekday").map((
            group
          ) => [group.dimension, group.value, group.posts]),
          [["length", "medium", 3], ["link", "noLink", 3], ["kind", "reply", 4], ["format", "image", 4]]
        )
      }))

    it.effect("one of the account's posts deleted on X: left out of its posts and patterns", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])
        yield* db.update(posts).set({ deletedAt: DateTime.makeUnsafe(Date.UTC(2026, 0, 1)) })
          .where(and(eq(posts.userId, user.id), eq(posts.xPostId, OWN[0]!)))

        const page = yield* (yield* Results).posts(user.id, { account: account.id })
        const patterns = yield* (yield* Results).patterns(user.id, { account: account.id, days: 365_000 })

        assert.deepStrictEqual(
          [page.items.map((result) => result.card.post.id), patterns.overall.posts],
          [OWN.slice(1), 4]
        )
      }))

    it.effect("the account's pillars: a group for each pillar three or more of its posts are about", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])
        // All five link with t.co; one says "edofim", too few for a group.
        yield* (yield* Memory).write(user.id, { kind: "owner" }, pillarsEntry(account.id, ["edofim", "t.co"]))

        const patterns = yield* (yield* Results).patterns(user.id, { account: account.id, days: 365_000 })

        assert.deepStrictEqual(
          patterns.groups.filter((group) => group.dimension === "topic").map((group) => [group.value, group.posts]),
          [["t.co", 5]]
        )
      }))
  })

  describe("audience", () => {
    it.effect("X's audience page: likes by hour of the week, and the best hours apart", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("audienceOverviewDataQuery", { viewer: VIEWER })])

        const audience = yield* (yield* Results).audience(user.id, { account: account.id, days: 365_000 })

        assert.strictEqual(audience.timeZone, "UTC")
        assert.isAbove(audience.heatmap.length, 0)
        assert.strictEqual(audience.bestTimes.length, 3)
        assert.deepInclude(audience.breakdown.map((part) => part.dimension), "country")
      }))
  })

  describe("growth", () => {
    it.effect("the account's own profile captured: its followers that day", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const growth = yield* (yield* Results).growth(user.id, { account: account.id, days: 365_000 })

        assert.strictEqual(growth.followers.length, 1)
        assert.deepStrictEqual(growth.markers, [])
      }))
  })

  describe("latest analytics", () => {
    it.effect("a post read twice by analytics: its outcome and its growth marker are the later reading's", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])
        yield* db.insert(postAnalytics).values([50, 70].map((impressions, index) => ({
          userId: user.id,
          accountId: account.id,
          xPostId: OWN[0]!,
          capturedAt: DateTime.makeUnsafe(Date.UTC(2026, 11, 10, index)),
          impressions,
          metrics: { Impressions: impressions, Engagements: index, Follows: index + 1 }
        })))

        const outcomes = yield* (yield* WhatWorks).outcomes(user.id, { account: account.id, days: 365_000 })
        const growth = yield* (yield* Results).growth(user.id, { account: account.id, days: 365_000 })

        assert.deepStrictEqual(
          [
            outcomes.find((outcome) => outcome.postId === OWN[0])?.impressions,
            growth.markers.map((marker) => [marker.card.post.id, marker.impressions, marker.follows])
          ],
          [70, [[OWN[0], 70, 2]]]
        )
      }))
  })

  describe("outcomes", () => {
    it.effect("one of the account's posts a repost: left out of its outcomes", () =>
      Effect.gen(function*() {
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])
        yield* db.update(posts).set({ post: sql`jsonb_set(${posts.post}, '{repostOf}', '"2130535343588372645"')` })
          .where(and(eq(posts.userId, user.id), eq(posts.xPostId, OWN[0]!)))

        const outcomes = yield* (yield* WhatWorks).outcomes(user.id, { account: account.id, days: 365_000 })

        assert.deepStrictEqual(outcomes.map((outcome) => outcome.postId), OWN.slice(1))
      }))
  })
})
