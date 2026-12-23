import { assert, describe, layer } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Mentions } from "../../../../src/modules/mentions/Mentions.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { responseRecord, VIEWER } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { ingest } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

// In the `TweetDetail` fixture, two people reply to @pezenabibefefu's thread; he answers the first.
const THREAD_AUTHOR = { id: "25161893", handle: "pezenabibefefu" }
const ANSWERED = "2130496177177620645"
const WAITING = "2130535343588372645"

layer(TestFeatures)("Mentions", (it) => {
  describe("mentions", () => {
    it.effect("two replies to the account, one answered: both, newest first, with their state", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const page = yield* (yield* Mentions).mentions(user.id, { account: account.id })

        assert.deepStrictEqual(
          page.items.map((mention) => [mention.card.post.id, mention.kind, mention.answered]),
          [[WAITING, "replied", false], [ANSWERED, "replied", true]]
        )
      }))

    it.effect("a page at a time: each mention once, in order", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])
        const mentions = yield* Mentions

        const first = yield* mentions.mentions(user.id, { account: account.id, pageSize: 1 })
        const second = yield* mentions.mentions(user.id, {
          account: account.id,
          pageSize: 1,
          pageToken: first.nextPageToken ?? undefined
        })

        assert.deepStrictEqual(
          [...first.items, ...second.items].map((mention) => mention.card.post.id),
          [WAITING, ANSWERED]
        )
        assert.isNull(second.nextPageToken)
      }))

    it.effect("only those unanswered: the one waiting", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(THREAD_AUTHOR.handle))
        yield* ingest(user.id, [responseRecord("TweetDetail", { viewer: THREAD_AUTHOR })])

        const page = yield* (yield* Mentions).mentions(user.id, { account: account.id, unanswered: true })

        assert.deepStrictEqual(page.items.map((mention) => mention.card.post.id), [WAITING])
      }))

    it.effect("a repost of the account’s post: not a mention, nobody waiting", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const originalAuthor = { id: "903407050556436645", handle: "lurir_t" }
        const account = yield* (yield* Accounts).create(user.id, accountInput(originalAuthor.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: originalAuthor })])

        const page = yield* (yield* Mentions).mentions(user.id, { account: account.id })

        assert.deepStrictEqual(page.items.filter((mention) => mention.card.post.repostOf !== null), [])
      }))

    it.effect("a quote of the account’s post: quoted, and waiting", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const quotedAuthor = { id: "1974625581270036645", handle: "NeKezat_Omo" }
        const account = yield* (yield* Accounts).create(user.id, accountInput(quotedAuthor.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: quotedAuthor })])

        const page = yield* (yield* Mentions).mentions(user.id, { account: account.id, unanswered: true })

        assert.deepStrictEqual(
          page.items.filter((mention) => mention.kind === "quoted").map((mention) => mention.card.post.id),
          ["2130431152882708645"]
        )
      }))

    it.effect("an account tide hasn't learned the X id of: nothing yet", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("nobody_yet"))
        yield* ingest(user.id, [responseRecord("TweetDetail")])

        const page = yield* (yield* Mentions).mentions(user.id, { account: account.id })

        assert.deepStrictEqual(page, { items: [], nextPageToken: null })
      }))
  })

  describe("notifications", () => {
    it.effect("X's notifications: each with the people it names, the latest first", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("NotificationsTimeline", { viewer: VIEWER })])

        const page = yield* (yield* Mentions).notifications(user.id, { account: account.id })

        assert.strictEqual(page.items.length, 4)
        assert.isTrue(
          page.items.every((item, index) =>
            index === 0 || item.at.epochMilliseconds <= page.items[index - 1]!.at.epochMilliseconds
          )
        )
        assert.deepStrictEqual(
          page.items.find((item) => item.kind === "like")?.actors.map((person) => person.id).sort(),
          ["1561865802351636645", "1720591687484436645"]
        )
      }))
  })
})
