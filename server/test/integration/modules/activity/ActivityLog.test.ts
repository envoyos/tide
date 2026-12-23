import { assert, describe, layer } from "@effect/vitest"
import { InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import { CaptureId, XPostId } from "@envoyos/tide-domain/Ids"
import { asc, eq } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Activity } from "../../../../src/modules/activity/Activity.ts"
import { ActivityLog } from "../../../../src/modules/activity/ActivityLog.ts"
import { posts } from "../../../../src/modules/posts/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { browsingRecords, responseRecord, VIEWER } from "../../../fixtures/Captures.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { ingest } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const CAPTURE = CaptureId.make("capture_01m9d3xr80f8dr5gymwqvafe69")
const NINE = Date.UTC(2026, 11, 9, 9)
const MINUTE = 60_000
const NO_ROWS = { actions: [], clicks: [], views: [], watches: [], searches: [] }

layer(TestFeatures)("ActivityLog", (it) => {
  describe("timeline", () => {
    it.effect("a reply and a search: newest first, each as it was", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [
          responseRecord("CreateTweet", { viewer: VIEWER, capturedAt: NINE }),
          responseRecord("SearchTimeline", { capturedAt: NINE + MINUTE })
        ])

        const page = yield* (yield* ActivityLog).timeline(user.id, { account: account.id, kinds: ["action", "search"] })

        assert.deepStrictEqual(
          page.items.map((item) =>
            item.kind === "search"
              ? [item.kind, item.query, item.product]
              : item.kind === "action"
              ? [item.kind, item.action, item.text, item.post?.post.id]
              : [item.kind]
          ),
          [["search", "onorog etena", "Top"], ["action", "reply", "ogutu umin vam", undefined]]
        )
      }))

    it.effect("only reads asked for: the posts on screen, newest first", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER }), ...browsingRecords("seen")])

        const page = yield* (yield* ActivityLog).timeline(user.id, {
          account: account.id,
          kinds: ["read"],
          pageSize: 3
        })

        assert.deepStrictEqual(page.items.map((item) => item.kind), ["read", "read", "read"])
        assert.isTrue(
          page.items.every((item, index) =>
            index === 0 || item.at.epochMilliseconds <= page.items[index - 1]!.at.epochMilliseconds
          )
        )
      }))

    it.effect("a page and the next: no item twice", () =>
      Effect.gen(function*() {
        const log = yield* ActivityLog
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER }), ...browsingRecords("seen")])

        const first = yield* log.timeline(user.id, { account: account.id, pageSize: 5 })
        const second = yield* log.timeline(user.id, {
          account: account.id,
          pageSize: 5,
          pageToken: first.nextPageToken!
        })
        const seen = [...first.items, ...second.items].map((item) =>
          `${item.kind}:${item.at.epochMilliseconds}:${item.kind === "read" ? item.post?.post.id : ""}`
        )

        assert.strictEqual(new Set(seen).size, 10)
        assert.isTrue(second.items[0]!.at.epochMilliseconds <= first.items[4]!.at.epochMilliseconds)
      }))

    it.effect("a page token tide didn't make: InvalidRequest", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))

        const error = yield* (yield* ActivityLog).timeline(user.id, { account: account.id, pageToken: "nope" }).pipe(
          Effect.flip
        )

        assert.deepStrictEqual(error, new InvalidRequest({ field: "pageToken", problem: "invalid" }))
      }))

    it.effect("another user's account: NotFound", () =>
      Effect.gen(function*() {
        const owner = yield* ownerFixture
        const other = yield* ownerFixture
        const account = yield* (yield* Accounts).create(owner.user.id, accountInput(VIEWER.handle))

        const error = yield* (yield* ActivityLog).timeline(other.user.id, { account: account.id }).pipe(Effect.flip)

        assert.strictEqual(error._tag, "NotFound")
        assert.instanceOf(error, NotFound)
      }))
  })

  describe("sessions", () => {
    it.effect("pieces from captures five minutes apart: one session, their counts summed", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        const piece = (start: number, end: number, read: number, engaged: number) => ({
          accountId: account.id,
          captureId: CAPTURE,
          startedAt: DateTime.makeUnsafe(start),
          endedAt: DateTime.makeUnsafe(end),
          pages: 1,
          read,
          engaged
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [piece(NINE, NINE + 2 * MINUTE, 6, 0), piece(NINE + 7 * MINUTE, NINE + 9 * MINUTE, 6, 1)]
        })

        const page = yield* (yield* ActivityLog).sessions(user.id, {
          account: account.id,
          since: DateTime.makeUnsafe(0)
        })

        assert.deepStrictEqual(page.items.map((session) => ({ ...session })), [{
          startedAt: DateTime.makeUnsafe(NINE),
          endedAt: DateTime.makeUnsafe(NINE + 9 * MINUTE),
          pages: 2,
          read: 12,
          engaged: 1,
          style: "engaging",
          engagedShare: 1 / 12
        }])
      }))

    it.effect("pieces twenty minutes apart: two sessions, the latest first", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        const piece = (start: number) => ({
          accountId: account.id,
          captureId: CAPTURE,
          startedAt: DateTime.makeUnsafe(start),
          endedAt: DateTime.makeUnsafe(start + MINUTE),
          pages: 1,
          read: 12,
          engaged: 0
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [piece(NINE), piece(NINE + 21 * MINUTE)]
        })

        const page = yield* (yield* ActivityLog).sessions(user.id, {
          account: account.id,
          since: DateTime.makeUnsafe(0)
        })

        assert.deepStrictEqual(
          page.items.map((session) => [session.startedAt.epochMilliseconds, session.style]),
          [[NINE + 21 * MINUTE, "scrolling"], [NINE, "scrolling"]]
        )
      }))
    it.effect("a piece inside a longer one, then a page and the next: each session once, whole", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        const piece = (start: number, end: number) => ({
          accountId: account.id,
          captureId: CAPTURE,
          startedAt: DateTime.makeUnsafe(start),
          endedAt: DateTime.makeUnsafe(end),
          pages: 1,
          read: 12,
          engaged: 0
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [
            piece(NINE, NINE + 30 * MINUTE),
            piece(NINE + 5 * MINUTE, NINE + 6 * MINUTE),
            // Twenty-nine minutes after the piece before it, but five after the session's end.
            piece(NINE + 35 * MINUTE, NINE + 36 * MINUTE),
            piece(NINE + 60 * MINUTE, NINE + 61 * MINUTE)
          ]
        })
        const log = yield* ActivityLog
        const query = { account: account.id, since: DateTime.makeUnsafe(0), pageSize: 1 }

        const first = yield* log.sessions(user.id, query)
        const second = yield* log.sessions(user.id, { ...query, pageToken: first.nextPageToken ?? undefined })

        assert.deepStrictEqual(
          [...first.items, ...second.items].map((session) => [
            session.startedAt.epochMilliseconds,
            session.endedAt.epochMilliseconds,
            session.pages
          ]),
          [[NINE + 60 * MINUTE, NINE + 61 * MINUTE, 1], [NINE, NINE + 36 * MINUTE, 3]]
        )
        assert.isNull(second.nextPageToken)
      }))
  })

  describe("reading", () => {
    it.effect("a post on screen twice: its time summed, once", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        const view = (dwellMs: number, at: number) => ({
          accountId: account.id,
          captureId: CAPTURE,
          record: 0,
          xPostId: XPostId.make("2130205130228756645"),
          dwellMs,
          pageUrl: null,
          at: DateTime.makeUnsafe(at)
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [],
          views: [view(1500, NINE), view(1500, NINE + MINUTE)]
        })

        const page = yield* (yield* ActivityLog).reading(user.id, { account: account.id })

        assert.deepStrictEqual(
          page.items.map((
            read
          ) => [read.card.post.id, read.dwellMs, read.views, read.lastReadAt.epochMilliseconds, read.engaged]),
          [["2130205130228756645", 3000, 2, NINE + MINUTE, false]]
        )
      }))

    it.effect("a post read for less than the least time asked: left out", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [],
          views: [{
            accountId: account.id,
            captureId: CAPTURE,
            record: 0,
            xPostId: XPostId.make("2130205130228756645"),
            dwellMs: 1500,
            pageUrl: null,
            at: DateTime.makeUnsafe(NINE)
          }]
        })

        const page = yield* (yield* ActivityLog).reading(user.id, { account: account.id, minDwell: 2000 })

        assert.deepStrictEqual(page.items, [])
      }))

    it.effect("pages one post at a time: latest read first, ties by post, each once, its time totalled", () =>
      Effect.gen(function*() {
        const log = yield* ActivityLog
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        const [a, b, c] = (yield* (yield* Database).select({ id: posts.xPostId }).from(posts).where(
          eq(posts.userId, user.id)
        ).orderBy(asc(posts.xPostId)).limit(3)).map((row) => row.id)
        const view = (xPostId: XPostId, record: number, dwellMs: number, at: number) => ({
          accountId: account.id,
          captureId: CAPTURE,
          record,
          xPostId,
          dwellMs,
          pageUrl: null,
          at: DateTime.makeUnsafe(at)
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [],
          views: [
            view(a!, 0, 1500, NINE),
            view(a!, 1, 1500, NINE + 3 * MINUTE),
            view(b!, 1, 2500, NINE + 3 * MINUTE),
            view(c!, 0, 3000, NINE),
            view(c!, 2, 1000, NINE + 5 * MINUTE),
            view(c!, 3, 500, NINE + 5 * MINUTE),
            // A post the library doesn't hold: never on a page.
            view(XPostId.make("1"), 4, 9000, NINE + 6 * MINUTE)
          ]
        })

        const read = []
        let token: string | undefined
        do {
          const page = yield* log.reading(user.id, { account: account.id, pageSize: 1, pageToken: token })
          read.push(
            ...page.items.map((
              item
            ) => [item.card.post.id, item.dwellMs, item.views, item.lastReadAt.epochMilliseconds])
          )
          token = page.nextPageToken ?? undefined
        } while (token !== undefined)
        const since = yield* log.reading(user.id, { account: account.id, since: DateTime.makeUnsafe(NINE + MINUTE) })

        assert.deepStrictEqual(read, [
          [c, 4500, 3, NINE + 5 * MINUTE],
          [b, 2500, 1, NINE + 3 * MINUTE],
          [a, 3000, 2, NINE + 3 * MINUTE]
        ])
        assert.deepStrictEqual(since.items.map((item) => [item.card.post.id, item.dwellMs, item.views]), [[b, 2500, 1]])
      }))
  })

  describe("searches", () => {
    it.effect("a search and a post opened right after: the post with the search", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [
          responseRecord("HomeTimeline", { viewer: VIEWER }),
          responseRecord("SearchTimeline", { capturedAt: NINE })
        ])
        yield* (yield* Activity).save(yield* Database, user.id, {
          ...NO_ROWS,
          sessions: [],
          clicks: [{
            accountId: account.id,
            captureId: CAPTURE,
            record: 0,
            kind: "openPost",
            xPostId: XPostId.make("2130205130228756645"),
            handle: null,
            href: null,
            label: null,
            at: DateTime.makeUnsafe(NINE + 2 * MINUTE)
          }]
        })

        const page = yield* (yield* ActivityLog).searches(user.id, { account: account.id })

        assert.deepStrictEqual(
          page.items.map((search) => [search.query, search.opened.map((card) => card.post.id)]),
          [["onorog etena", ["2130205130228756645"]]]
        )
      }))
  })

  describe("videos", () => {
    it.effect("videos played, their posts not captured: how far each went, without a card", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER }), ...browsingRecords("ui")])

        const page = yield* (yield* ActivityLog).videos(user.id, { account: account.id })

        const watched = page.items.map((video) => [video.plays, video.furthestS, video.durationS, video.ended])

        // The fixture's first video: played once, to 4 of its 30 seconds. Its post isn't in the capture: no card.
        assert.strictEqual(watched.length, 5)
        assert.deepInclude(watched, [1, 4, 30, false])
        assert.isTrue(page.items.every((video) => video.post === null))
      }))
  })
})
