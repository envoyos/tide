import { assert, describe, layer } from "@effect/vitest"
import { XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { dayOf } from "@envoyos/tide-domain/time/LocalClock"
import * as ChatTest from "effect/chat/ChatTest"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { postAnalytics } from "../../../../src/modules/analytics/tables.ts"
import { HealthDaily } from "../../../../src/modules/health/HealthDaily.ts"
import { HealthExplain } from "../../../../src/modules/health/HealthExplain.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { responseRecord } from "../../../fixtures/Captures.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { linkedUser } from "../../../fixtures/Telegram.ts"
import { RecordedModel } from "../../../utils/RecordedModel.ts"
import { ingest, savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const ME = { id: "1100000000000000001", handle: "viewer_one" }
const DAY = 86_400_000
const ZONE = "Asia/Kolkata"

layer(TestFeatures)("HealthDaily", (it) => {
  // A linked user in Kolkata whose account a capture verified a day ago, with a month of posts: 4,000 views each for
  // three weeks, then 400 each for the last week, two a day.
  const month = Effect.gen(function*() {
    const { thread, user } = yield* linkedUser
    yield* (yield* UserSettings).update(user.id, { timeZone: ZONE })
    const account = yield* (yield* Accounts).create(user.id, accountInput(ME.handle))
    yield* ingest(user.id, [responseRecord("UserByScreenName", { viewer: ME, capturedAt: 0 })])
    yield* TestClock.adjust("1 day")
    const now = (yield* DateTime.now).epochMilliseconds
    const yesterday = dayOf(now - DAY, ZONE)
    const end = Date.parse(`${dayOf(now, ZONE)}T00:00:00+05:30`)
    const ids = Array.from({ length: 56 }, (_, n) => XPostId.make(`${now}${String(n).padStart(2, "0")}`))
    yield* savePosts(
      user.id,
      ids.map((id, n) => {
        const at = end - (Math.floor(n / 2) + 0.5) * DAY + (n % 2) * 3_600_000
        return plainPost({
          id,
          authorId: XUserId.make(ME.id),
          conversationId: id,
          createdAt: DateTime.makeUnsafe(at),
          counts: { views: n < 14 ? 400 : 4000, likes: 1, replies: 0, reposts: 0, quotes: 0, bookmarks: 0 }
        })
      })
    )
    return { user, thread, account, yesterday, ids, end }
  })

  describe("compute", () => {
    it.effect("writes a day from a seeded month: reach down to a tenth of the month's, reachDrop raised", () =>
      Effect.gen(function*() {
        const { account, user, yesterday } = yield* month

        const { day, newFlags } = yield* (yield* HealthDaily).compute(user.id, account.id, yesterday)

        assert.deepStrictEqual(
          {
            reach: [day.reachMedian7d, day.reachMedian28d],
            posts7d: day.posts7d,
            postsToday: day.postsToday,
            flags: day.flags,
            newFlags
          },
          {
            reach: [400, 4000],
            posts7d: 14,
            postsToday: 2,
            flags: [{ code: "reachDrop", value: 0.1, threshold: 0.6 }],
            newFlags: ["reachDrop"]
          }
        )
      }))

    it.effect("reads each post's latest analytics as of the day's end, not a later one", () =>
      Effect.gen(function*() {
        const { account, end, ids, user, yesterday } = yield* month
        // The last week's posts: read at 800 impressions before the day ended, at 1 after.
        yield* (yield* Database).insert(postAnalytics).values(
          ids.slice(0, 14).flatMap((xPostId) =>
            [[end - 60_000, 800], [end + 60_000, 1]].map(([at, impressions]) => ({
              userId: user.id,
              accountId: account.id,
              xPostId,
              capturedAt: DateTime.makeUnsafe(at!),
              impressions: impressions!,
              metrics: { Impressions: impressions!, Engagements: 8 }
            }))
          )
        )

        const { day } = yield* (yield* HealthDaily).compute(user.id, account.id, yesterday)

        assert.deepStrictEqual([day.reachMedian7d, day.engagementRate7d], [800, 0.01])
      }))
  })

  describe("sweep", () => {
    it.effect("explains a new flag once with Sonnet and sends it once", () =>
      Effect.gen(function*() {
        const { account, thread, user, yesterday } = yield* month
        yield* (yield* RecordedModel).answer({
          job: "healthExplain",
          subject: `${account.id}:${yesterday}`,
          value: { explanation: "The last week's posts were links; the month before, stories." }
        })
        const health = yield* HealthExplain

        yield* health.sweep(user.id)
        yield* health.sweep(user.id)
        const messages = yield* (yield* ChatTest.ChatTest).messages(thread)

        assert.deepStrictEqual(messages.map((message) => message.text), [
          "**Reach on @viewer\\_one is 10% of its usual, under 60%.**\n\n" +
          "The last week's posts were links; the month before, stories."
        ])
      }))
  })
})
