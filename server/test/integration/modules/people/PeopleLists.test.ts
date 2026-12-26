import { assert, describe, layer } from "@effect/vitest"
import { CaptureId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { isInList, SMART_LISTS } from "@envoyos/tide-domain/people/SmartLists"
import { XUser } from "@envoyos/tide-domain/x/XUser"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Activity } from "../../../../src/modules/activity/Activity.ts"
import { Engagement } from "../../../../src/modules/engagement/Engagement.ts"
import { Directory } from "../../../../src/modules/people/Directory.ts"
import { People } from "../../../../src/modules/people/People.ts"
import { PeopleLists } from "../../../../src/modules/people/PeopleLists.ts"
import type { Signals } from "../../../../src/modules/people/PeopleSignals.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { responseRecord, VIEWER } from "../../../fixtures/Captures.ts"
import { fullPerson } from "../../../fixtures/People.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { ingest, savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

// The people around @viewer_one in the `HomeTimeline` fixture: three mutuals, two the account follows, three strangers.
const CONTACT = XUserId.make("50327717")
const CONTACT_POST = XPostId.make("2130542264189972645")
const DAY = 86_400_000
const CAPTURE = CaptureId.make("capture_01m9d3xr80f8dr5gymwqvafe69")
const ME = XUserId.make("100")

layer(TestFeatures)("PeopleLists", (it) => {
  describe("list", () => {
    it.effect("mutuals: those following each other with the account, the most followed first", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])

        const page = yield* (yield* PeopleLists).list(user.id, "mutuals", { account: account.id })

        assert.deepStrictEqual(page.items.map((person) => person.profile.handle), [
          "MuvirulodIsa",
          "ifarifatuta_fur",
          "dadinoti"
        ])
      }))

    it.effect("notable followers: the follower with over 5000 followers, until a later capture shows fewer", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        const lists = yield* PeopleLists

        const page = yield* lists.list(user.id, "notableFollowers", { account: account.id })
        const notable = page.items[0]!.profile
        yield* (yield* People).save(yield* Database, user.id, [{
          user: XUser.make({ ...notable, followers: 4000 }),
          seenAt: DateTime.makeUnsafe("2100-01-01T00:00:00Z")
        }])
        const after = yield* lists.list(user.id, "notableFollowers", { account: account.id })

        assert.deepStrictEqual(
          [page.items.map((person) => [person.profile.handle, person.profile.followers]), after.items],
          [[["MuvirulodIsa", 14751]], []]
        )
      }))

    it.effect("someone who liked the account's posts twice this week, never answered: engages, unanswered", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        yield* (yield* Engagement).save(yield* Database, user.id, {
          notifications: [],
          interactions: [XPostId.make("1"), XPostId.make("2")].map((xPostId) => ({
            accountId: account.id,
            xUserId: CONTACT,
            kind: "liked",
            xPostId,
            at: DateTime.makeUnsafe(NOW - DAY)
          }))
        })

        const page = yield* (yield* PeopleLists).list(user.id, "engagesUnanswered", { account: account.id })

        assert.deepStrictEqual(
          page.items.map((person) => [person.profile.handle, person.fromThem, person.fromAccount]),
          [["vereduzobu", 2, 0]]
        )
      }))

    it.effect("the account liking one of their posts back: answered, out of the list", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        yield* (yield* Engagement).save(yield* Database, user.id, {
          notifications: [],
          interactions: [XPostId.make("1"), XPostId.make("2")].map((xPostId) => ({
            accountId: account.id,
            xUserId: CONTACT,
            kind: "liked",
            xPostId,
            at: DateTime.makeUnsafe(NOW - DAY)
          }))
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          clicks: [],
          views: [],
          watches: [],
          searches: [],
          sessions: [],
          actions: [{
            accountId: account.id,
            captureId: CAPTURE,
            record: 0,
            kind: "like",
            xPostId: CONTACT_POST,
            xUserId: null,
            text: null,
            madePostId: null,
            at: DateTime.makeUnsafe(NOW - DAY / 2)
          }]
        })

        const page = yield* (yield* PeopleLists).list(user.id, "engagesUnanswered", { account: account.id })

        assert.deepStrictEqual(page.items, [])
      }))

    it.effect("someone who followed the account two days ago: a new follower", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        // Signed out: the people, and no standing that would be newer than the sightings below.
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: null })])
        const seen = (followedBy: boolean, at: number) => ({
          accountId: account.id,
          xUserId: CONTACT,
          relationship: { following: false, followedBy },
          seenAt: DateTime.makeUnsafe(at)
        })
        yield* (yield* People).relate(yield* Database, user.id, [seen(false, NOW - 3 * DAY), seen(true, NOW - 2 * DAY)])

        const page = yield* (yield* PeopleLists).list(user.id, "newFollowers", { account: account.id })

        assert.deepStrictEqual(page.items.map((person) => person.profile.handle), ["vereduzobu"])
      }))

    it.effect("the next page after the cursor's person left the list: the people after them, never page 1 again", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        const lists = yield* PeopleLists
        const first = yield* lists.list(user.id, "mutuals", { account: account.id, pageSize: 2 })
        const last = first.items[1]!.profile
        // The account unfollows them, seen after the fixture's capture.
        yield* (yield* People).relate(yield* Database, user.id, [{
          accountId: account.id,
          xUserId: last.id,
          relationship: { following: false, followedBy: true },
          seenAt: DateTime.makeUnsafe("2100-01-01T00:00:00Z")
        }])

        const next = yield* lists.list(user.id, "mutuals", {
          account: account.id,
          pageSize: 2,
          pageToken: first.nextPageToken!
        })

        assert.deepStrictEqual(
          [first.items.map((person) => person.profile.handle), next.items.map((person) => person.profile.handle)],
          [["MuvirulodIsa", "ifarifatuta_fur"], ["dadinoti"]]
        )
      }))

    it.effect("page 1 again after someone left the list, mid-walk: without them", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        const lists = yield* PeopleLists
        const first = yield* lists.list(user.id, "mutuals", { account: account.id, pageSize: 2 })
        yield* lists.list(user.id, "mutuals", { account: account.id, pageSize: 2, pageToken: first.nextPageToken! })
        yield* (yield* People).relate(yield* Database, user.id, [{
          accountId: account.id,
          xUserId: first.items[0]!.profile.id,
          relationship: { following: false, followedBy: true },
          seenAt: DateTime.makeUnsafe("2100-01-01T00:00:00Z")
        }])

        const again = yield* lists.list(user.id, "mutuals", { account: account.id, pageSize: 2 })

        assert.deepStrictEqual(again.items.map((person) => person.profile.handle), ["ifarifatuta_fur", "dadinoti"])
      }))

    it.effect("every list over a varied crowd: the members and values the rules give over everyone's signals", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const ago = (days: number) => DateTime.makeUnsafe(NOW - days * DAY)
        const db = yield* Database
        const { user } = yield* ownerFixture
        const accounts = yield* Accounts
        yield* accounts.create(user.id, accountInput("me"))
        const account = (yield* accounts.identify(user.id, "me", ME))!
        const crowd = Array.from({ length: 30 }, (_, n) => ({ n, id: XUserId.make(String(300 + n)) }))
        const person = (n: number, id: XUserId, followers: number) =>
          fullPerson({ id, handle: `person${n}`, followers })

        // Followers 40 days ago, and now: some grew enough to be rising, some are notable.
        yield* (yield* People).save(db, user.id, [
          ...crowd.map(({ id, n }) => ({ user: person(n, id, 400 + n * 300), seenAt: ago(40) })),
          ...crowd.map(({ id, n }) => ({
            user: person(n, id, n % 4 === 0 ? 400 + n * 600 : 400 + n * 300),
            seenAt: ago(0)
          }))
        ])
        // How they stand, and when that changed: followed or unfollowed the account at different days.
        yield* (yield* People).relate(db, user.id, [
          ...crowd.map(({ id, n }) => ({
            accountId: account.id,
            xUserId: id,
            relationship: { following: n % 2 === 0, followedBy: n % 3 === 0 },
            seenAt: ago(60)
          })),
          ...crowd.map(({ id, n }) => ({
            accountId: account.id,
            xUserId: id,
            relationship: { following: n % 2 === 0, followedBy: n % 3 !== 0 },
            seenAt: ago(n % 12)
          }))
        ])
        // Their posts, some liked back by the account, some read.
        yield* savePosts(
          user.id,
          crowd.flatMap(({ id, n }) =>
            Array.from(
              { length: n % 7 },
              (_, post) => plainPost({ id: XPostId.make(`${n}0${post}`), authorId: id, createdAt: ago(n % 40) })
            )
          )
        )
        yield* (yield* Engagement).save(db, user.id, {
          notifications: [],
          interactions: crowd.flatMap(({ id, n }) =>
            Array.from({ length: n % 5 }, (_, like) => ({
              accountId: account.id,
              xUserId: id,
              kind: "liked",
              xPostId: XPostId.make(`9${n}0${like}`),
              at: ago(n % 3 === 2 ? 25 + like : like % 2 === 0 ? 2 + n % 3 : 25 + n % 20)
            }))
          )
        })
        let record = 0
        yield* (yield* Activity).save(db, user.id, {
          clicks: [],
          watches: [],
          searches: [],
          sessions: [],
          actions: crowd.flatMap(({ id, n }) =>
            Array.from({ length: n % 7 === 1 ? 0 : n % 5 }, (_, like) => ({
              accountId: account.id,
              captureId: CAPTURE,
              record: record++,
              kind: like === 0 && n % 5 === 0 ? "follow" : "like",
              xPostId: like === 0 && n % 5 === 0 ? null : XPostId.make(`${n}0${like % Math.max(1, n % 7)}`),
              xUserId: like === 0 && n % 5 === 0 ? id : null,
              text: null,
              madePostId: null,
              at: ago(n % 2 === 0 ? 1 + n % 10 : 30 + n % 15)
            }))
          ),
          views: crowd.flatMap(({ n }) =>
            Array.from({ length: n % 7 }, (_, post) => ({
              accountId: account.id,
              captureId: CAPTURE,
              record: record++,
              xPostId: XPostId.make(`${n}0${post}`),
              dwellMs: 2000,
              pageUrl: null,
              at: ago(n % 9)
            }))
          )
        })

        const lists = yield* PeopleLists
        const everyone = yield* lists.signals(user.id, account.id)
        const activeAt = (signals: Signals) =>
          Math.max(signals.lastInteractionAt ?? 0, signals.followedAt ?? 0, signals.unfollowedAt ?? 0)
        const shown = (
          id: XUserId,
          signals: Pick<Signals, "follows" | "followedBy" | "read"> & {
            readonly fromThem: number
            readonly fromAccount: number
            readonly lastInteractionAt: number | null
          }
        ) => [
          id,
          signals.follows,
          signals.followedBy,
          signals.fromThem,
          signals.fromAccount,
          signals.read,
          signals.lastInteractionAt
        ]

        const listed = Object.fromEntries(
          yield* Effect.forEach(
            SMART_LISTS,
            (list) =>
              Effect.map(
                lists.list(user.id, list, { account: account.id, pageSize: 100 }),
                (page) =>
                  [
                    list,
                    page.items.map((item) =>
                      shown(item.profile.id, {
                        ...item,
                        lastInteractionAt: item.lastInteractionAt?.epochMilliseconds ?? null
                      })
                    )
                  ] as const
              )
          )
        )
        const ruled = Object.fromEntries(SMART_LISTS.map((list) =>
          [
            list,
            [...everyone].filter(([, signals]) => isInList(list, signals, NOW)).sort(([a, x], [b, y]) =>
              activeAt(y) - activeAt(x) || y.followers - x.followers || (a < b ? -1 : 1)
            ).map(([id, signals]) =>
              shown(id, { ...signals, fromThem: signals.fromThem.recent, fromAccount: signals.fromAccount.recent })
            )
          ] as const
        ))

        assert.deepStrictEqual(listed, ruled)
        assert.deepStrictEqual(SMART_LISTS.filter((list) => ruled[list]!.length === 0), [])
      }))

    it.effect("likes and views of a post saved before and of one saved after: each its author's", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        const known = XPostId.make("76")
        const later = XPostId.make("77")
        const at = DateTime.makeUnsafe(NOW - DAY)
        yield* savePosts(user.id, [plainPost({ id: known, authorId: CONTACT })])
        yield* (yield* Activity).save(db, user.id, {
          clicks: [],
          watches: [],
          searches: [],
          sessions: [],
          actions: [known, later].map((xPostId, record) => ({
            accountId: account.id,
            captureId: CAPTURE,
            record,
            kind: "like",
            xPostId,
            xUserId: null,
            text: null,
            madePostId: null,
            at
          })),
          views: [known, later].map((xPostId, record) => ({
            accountId: account.id,
            captureId: CAPTURE,
            record: 2 + record,
            xPostId,
            dwellMs: 2000,
            pageUrl: null,
            at
          }))
        })
        const lists = yield* PeopleLists
        const before = (yield* lists.signals(user.id, account.id)).get(CONTACT)

        yield* savePosts(user.id, [plainPost({ id: later, authorId: CONTACT })])
        const after = (yield* lists.signals(user.id, account.id)).get(CONTACT)

        assert.deepStrictEqual(
          [before?.fromAccount.recent, before?.read, after?.fromAccount.recent, after?.read],
          [1, 1, 2, 2]
        )
      }))

    it.effect("another user's account: NotFound", () =>
      Effect.gen(function*() {
        const owner = yield* ownerFixture
        const other = yield* ownerFixture
        const account = yield* (yield* Accounts).create(owner.user.id, accountInput(VIEWER.handle))

        const error = yield* (yield* PeopleLists).list(other.user.id, "mutuals", { account: account.id }).pipe(
          Effect.flip
        )

        assert.strictEqual(error._tag, "NotFound")
      }))
  })

  describe("counts", () => {
    it.effect("more people in a list than a page holds: each list counted whole, as its pages list it", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const db = yield* Database
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
        const crowd = Array.from({ length: 40 }, (_, n) => XUserId.make(String(500 + n)))
        yield* (yield* People).save(
          db,
          user.id,
          crowd.map((id, n) => ({
            user: fullPerson({ id, handle: `mutual${n}`, followers: 100 + n }),
            seenAt: DateTime.makeUnsafe(NOW)
          }))
        )
        yield* (yield* People).relate(
          db,
          user.id,
          crowd.map((xUserId) => ({
            accountId: account.id,
            xUserId,
            relationship: { following: true, followedBy: true },
            seenAt: DateTime.makeUnsafe(NOW)
          }))
        )
        const lists = yield* PeopleLists

        const counts = yield* lists.counts(user.id, account.id)
        const listed = Object.fromEntries(
          yield* Effect.forEach(SMART_LISTS, (list) =>
            Effect.map(
              lists.list(user.id, list, { account: account.id, pageSize: 100 }),
              (page) => [list, page.items.length] as const
            ))
        )

        assert.deepStrictEqual([counts.mutuals, counts], [40, listed])
      }))
  })
})

layer(TestFeatures)("Directory", (it) => {
  describe("get", () => {
    it.effect("a mutual with many followers: their profile, standing and lists for the account", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])

        const person = yield* (yield* Directory).get(user.id, "muvirulodisa")

        assert.deepStrictEqual(
          {
            handle: person.profile.handle,
            history: person.history.map((point) => point.followers),
            relations: person.relations.map((
              relation
            ) => [relation.accountId, relation.follows, relation.followedBy, relation.lists]),
            standing: person.standing
          },
          {
            handle: "MuvirulodIsa",
            history: [14751],
            relations: [[account.id, true, true, ["mutuals", "notableFollowers"]]],
            standing: { circle: null, reply: null }
          }
        )
      }))

    it.effect("a handle the captures never showed: NotFound", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture

        const error = yield* (yield* Directory).get(user.id, "nobody_here").pipe(Effect.flip)

        assert.deepStrictEqual(error._tag, "NotFound")
      }))
  })

  describe("history", () => {
    it.effect("their like, the account's reply and its follow: both ways, newest first", () =>
      Effect.gen(function*() {
        const NOW = (yield* DateTime.now).epochMilliseconds
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput(VIEWER.handle))
        yield* ingest(user.id, [responseRecord("HomeTimeline", { viewer: VIEWER })])
        yield* (yield* Engagement).save(yield* Database, user.id, {
          notifications: [],
          interactions: [{
            accountId: account.id,
            xUserId: CONTACT,
            kind: "liked",
            xPostId: XPostId.make("1"),
            at: DateTime.makeUnsafe(NOW - DAY)
          }]
        })
        yield* (yield* Activity).save(yield* Database, user.id, {
          clicks: [],
          views: [],
          watches: [],
          searches: [],
          sessions: [],
          actions: [{
            accountId: account.id,
            captureId: CAPTURE,
            record: 0,
            kind: "reply",
            xPostId: CONTACT_POST,
            xUserId: null,
            text: "Agreed",
            madePostId: null,
            at: DateTime.makeUnsafe(NOW - DAY / 2)
          }, {
            accountId: account.id,
            captureId: CAPTURE,
            record: 1,
            kind: "follow",
            xPostId: null,
            xUserId: CONTACT,
            text: null,
            madePostId: null,
            at: DateTime.makeUnsafe(NOW - DAY / 4)
          }]
        })

        const page = yield* (yield* Directory).history(user.id, "vereduzobu", { account: account.id })

        assert.deepStrictEqual(
          page.items.map((item) => [item.direction, item.kind, item.post?.post.id ?? null, item.text]),
          [
            ["fromAccount", "follow", null, null],
            ["fromAccount", "reply", CONTACT_POST, "Agreed"],
            ["fromThem", "liked", null, null]
          ]
        )
      }))
  })

  describe("search", () => {
    it.effect("a name or bio, in part and in any case: the people whose name, handle or bio holds it", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        yield* ingest(user.id, [responseRecord("HomeTimeline")])

        const directory = yield* Directory
        const byName = yield* directory.search(user.id, { q: "evivi" })
        const byBio = yield* directory.search(user.id, { q: "ABOLUPAFOTOP" })

        assert.deepStrictEqual(
          [byName.items.map((person) => person.handle), byBio.items.map((person) => person.handle)],
          [["vereduzobu"], ["vereduzobu"]]
        )
      }))
  })
})
