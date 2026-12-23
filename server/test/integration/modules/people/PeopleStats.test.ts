import { assert, describe, layer } from "@effect/vitest"
import { XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Engagement } from "../../../../src/modules/engagement/Engagement.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { People } from "../../../../src/modules/people/People.ts"
import { PeopleStats } from "../../../../src/modules/people/PeopleStats.ts"
import { posts } from "../../../../src/modules/posts/tables.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { circleEntry } from "../../../fixtures/Memory.ts"
import { fullPerson } from "../../../fixtures/People.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

// The test clock starts at the epoch: times are hours before it.
const NOW = 0
const HOUR = 3_600_000
const ME = XUserId.make("100")
const ANA = fullPerson({ id: XUserId.make("201"), handle: "ana" })
const BO = fullPerson({ id: XUserId.make("202"), handle: "bo" })

const at = (hoursAgo: number) => DateTime.makeUnsafe(NOW - hoursAgo * HOUR)
// Their reply to the account's post 1, in its own conversation.
const theirReply = (id: string, author: XUserId, hoursAgo: number) =>
  plainPost({
    id: XPostId.make(id),
    authorId: author,
    conversationId: XPostId.make(id),
    replyTo: { postId: XPostId.make("1"), userId: ME, handle: "me" },
    createdAt: at(hoursAgo)
  })
// The account's reply to their post, in that post's conversation.
const yourReply = (id: string, to: { readonly id: string; readonly author: XUserId }, hoursAgo: number) =>
  plainPost({
    id: XPostId.make(id),
    authorId: ME,
    conversationId: XPostId.make(to.id),
    replyTo: { postId: XPostId.make(to.id), userId: to.author, handle: "them" },
    createdAt: at(hoursAgo)
  })

layer(TestFeatures)("PeopleStats", (it) => {
  const world = Effect.gen(function*() {
    const { user } = yield* ownerFixture
    const accounts = yield* Accounts
    yield* accounts.create(user.id, accountInput("me"))
    const account = (yield* accounts.identify(user.id, "me", ME))!
    yield* (yield* People).save(yield* Database, user.id, [ANA, BO].map((person) => ({ user: person, seenAt: at(0) })))
    return { user, account }
  })

  describe("refresh", () => {
    it.effect("counts replies and likes both ways over 30 days, and waits on the oldest post unanswered", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* savePosts(user.id, [
          theirReply("11", ANA.id, 48),
          theirReply("12", ANA.id, 5),
          theirReply("13", ANA.id, 31 * 24),
          yourReply("21", { id: "12", author: ANA.id }, 4)
        ])
        yield* (yield* Engagement).save(yield* Database, user.id, {
          notifications: [],
          interactions: [{
            accountId: account.id,
            xUserId: ANA.id,
            kind: "liked",
            xPostId: XPostId.make("1"),
            at: at(1)
          }]
        })
        const stats = yield* PeopleStats

        yield* stats.refresh(user.id, account.id)
        const [row] = yield* stats.of(user.id, ANA.id)

        assert.deepStrictEqual(
          { ...row, computedAt: undefined },
          {
            accountId: account.id,
            xUserId: ANA.id,
            theirReplies30d: 2,
            yourReplies30d: 1,
            theirMentions30d: 0,
            theirLikes30d: 1,
            yourQuotes30d: 0,
            lastFromThemAt: at(1),
            lastFromYouAt: at(4),
            waitingSince: at(48),
            waitingPostId: "11",
            computedAt: undefined
          }
        )
      }))

    it.effect("writes the same row when run twice", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* savePosts(user.id, [theirReply("11", ANA.id, 3)])
        const stats = yield* PeopleStats

        yield* stats.refresh(user.id, account.id)
        const first = yield* stats.of(user.id, ANA.id)
        yield* stats.refresh(user.id, account.id)

        assert.deepStrictEqual(yield* stats.of(user.id, ANA.id), first)
      }))
  })

  describe("waiting", () => {
    it.effect("orders by circle, then the longest waiting", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* savePosts(user.id, [theirReply("11", ANA.id, 10), theirReply("12", BO.id, 2)])
        yield* (yield* Memory).write(user.id, { kind: "owner" }, circleEntry(BO.id, "inner"))
        const stats = yield* PeopleStats
        yield* stats.refresh(user.id, account.id)

        const page = yield* stats.waiting(user.id, { account: account.id })

        assert.deepStrictEqual(page.items.map((each) => [each.person.handle, each.standing.circle]), [
          ["bo", "inner"],
          ["ana", null]
        ])
      }))

    it.effect("the longest waiting first, and how many: as the list shows them", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        const db = yield* Database
        const cy = fullPerson({ id: XUserId.make("203"), handle: "cy" })
        yield* (yield* People).save(db, user.id, [{ user: cy, seenAt: at(0) }])
        yield* savePosts(user.id, [
          theirReply("11", ANA.id, 10),
          theirReply("12", BO.id, 2),
          theirReply("13", cy.id, 20)
        ])
        yield* (yield* Memory).write(user.id, { kind: "owner" }, circleEntry(BO.id, "inner"))
        const stats = yield* PeopleStats
        yield* stats.refresh(user.id, account.id)
        // Deleted since: nothing waits on it.
        yield* db.update(posts).set({ deletedAt: at(0) }).where(
          and(eq(posts.userId, user.id), eq(posts.xPostId, XPostId.make("13")))
        )

        const longest = yield* stats.longestWaiting(user.id, 10)
        const count = yield* stats.waitingCount(user.id)

        assert.deepStrictEqual(
          [longest.map((each) => each.person.handle), [...count.byAccount], count.people],
          [["ana", "bo"], [[account.id, 2]], 2]
        )
      }))

    it.effect("clears on Done, and opens again on a newer post of theirs", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* savePosts(user.id, [theirReply("11", ANA.id, 10)])
        const stats = yield* PeopleStats
        yield* stats.refresh(user.id, account.id)

        yield* stats.done(user.id, account.id, ANA.id)
        yield* stats.refresh(user.id, account.id)
        const afterDone = yield* stats.waiting(user.id, { account: account.id })
        yield* TestClock.adjust("1 hour")
        yield* savePosts(user.id, [theirReply("12", ANA.id, -0.5)])
        yield* stats.afterParse(user.id, [{ accountId: account.id, xUserId: ANA.id }])
        const afterNewer = yield* stats.waiting(user.id, { account: account.id })

        assert.deepStrictEqual(
          [afterDone.items.length, afterNewer.items.map((each) => each.post.post.id)],
          [0, ["12"]]
        )
      }))

    it.effect("never lists another user's people", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* savePosts(user.id, [theirReply("11", ANA.id, 3)])
        yield* (yield* PeopleStats).refresh(user.id, account.id)
        const other = yield* world

        const page = yield* (yield* PeopleStats).waiting(other.user.id, {})

        assert.deepStrictEqual(page.items, [])
      }))
  })

  describe("sweep", () => {
    it.effect("after a parse refreshed one person that day: still recomputes the rest, dropping who went quiet", () =>
      Effect.gen(function*() {
        const { account, user } = yield* world
        yield* (yield* UserSettings).update(user.id, { timeZone: "UTC" })
        // Bo's reply leaves the 30 days during the next day.
        yield* savePosts(user.id, [theirReply("11", ANA.id, 3), theirReply("12", BO.id, 30 * 24 - 12)])
        const stats = yield* PeopleStats
        yield* stats.refresh(user.id, account.id)

        yield* TestClock.adjust(Duration.hours(25))
        yield* stats.afterParse(user.id, [{ accountId: account.id, xUserId: ANA.id }])
        yield* TestClock.adjust(Duration.hours(3))
        yield* stats.sweep(user.id)

        assert.deepStrictEqual(
          [(yield* stats.of(user.id, ANA.id)).length, (yield* stats.of(user.id, BO.id)).length],
          [1, 0]
        )
      }))
  })
})
