import { assert, describe, it } from "@effect/vitest"
import { AccountId, CaptureId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import { accountRows } from "../../../../src/modules/capture/AccountRows.ts"
import { readCapture } from "../../../../src/modules/capture/Readings.ts"
import { browsingRecords, readOf, RECEIVED_AT, responseRecord, VIEWER } from "../../../fixtures/Captures.ts"

const ACCOUNT = AccountId.make("account_01m9d3xr80f8dr5gymwqvafe69")
const CAPTURE = CaptureId.make("capture_01m9d3xr80f8dr5gymwqvafe69")
const SIGNED_IN = new Map([[VIEWER.id, ACCOUNT]])
const MINE = [{ id: ACCOUNT, xUserId: VIEWER.id, verified: true }]
const AT = DateTime.makeUnsafe(Date.UTC(2026, 11, 9, 10))

describe("readCapture", () => {
  it("a reply made: the reply read as a post", () => {
    const read = readOf([responseRecord("CreateTweet")])

    assert.deepStrictEqual(read.posts.map(({ post }) => [post.id, post.text]), [[
      "2130565056037908645",
      "@loguroneb ozesi boko lab"
    ]])
  })

  it("an \"About this account\": read for the person it is about", () => {
    const read = readOf([responseRecord("AboutAccountQuery")])

    assert.deepStrictEqual(read.abouts.map(({ xUserId }) => xUserId), ["2032970027631636645"])
  })

  it("a response that isn't JSON: a failure of its operation", () => {
    const read = readOf([responseRecord("TweetDetail", { body: "{" })])

    assert.deepStrictEqual(
      [...read.tallies],
      [["TweetDetail", {
        responses: 1,
        items: 1,
        failures: 1,
        samples: [{ path: "", message: "the body isn't JSON (cut short, or not X's API)" }],
        firstFailedAt: Date.UTC(2026, 11, 9, 10),
        lastFailedAt: Date.UTC(2026, 11, 9, 10)
      }]]
    )
  })
})

describe("readCapture, edge cases", () => {
  it("the same response twice in a batch: read once", () => {
    const read = readOf([responseRecord("CreateTweet"), responseRecord("CreateTweet")])

    assert.deepStrictEqual([read.responses.length, read.tallies.get("CreateTweet")?.responses], [1, 1])
  })

  it("a browser clock an hour fast: every record read an hour earlier", () => {
    const read = readCapture([{ index: 0, record: responseRecord("CreateTweet") }], {
      receivedAt: RECEIVED_AT,
      sentAt: RECEIVED_AT.epochMilliseconds + 3_600_000
    })

    assert.deepStrictEqual([read.skew, read.responses[0]?.at.epochMilliseconds], [3_600_000, Date.UTC(2026, 11, 9, 9)])
  })

  it("a browser clock a minute off: read as it was stamped", () => {
    const read = readCapture([{ index: 0, record: responseRecord("CreateTweet") }], {
      receivedAt: RECEIVED_AT,
      sentAt: RECEIVED_AT.epochMilliseconds + 60_000
    })

    assert.deepStrictEqual([read.skew, read.responses[0]?.at.epochMilliseconds], [0, Date.UTC(2026, 11, 9, 10)])
  })

  it("X answering with an error status: counted, nothing read, no failure", () => {
    const read = readOf([{ ...responseRecord("TweetDetail"), status: 429 } as never])

    assert.deepStrictEqual(
      [read.tallies.get("TweetDetail")?.responses, read.tallies.get("TweetDetail")?.failures, read.posts],
      [1, 0, []]
    )
  })

  it("a home feed: its items counted (posts, people and failures), none failed", () => {
    const read = readOf([responseRecord("HomeTimeline")])

    assert.deepStrictEqual(
      [read.tallies.get("HomeTimeline")?.items, read.tallies.get("HomeTimeline")?.failures],
      [16, 0]
    )
  })
})

describe("accountRows", () => {
  it("a reply made: an action naming the post replied to and the reply", () => {
    const rows = accountRows(readOf([responseRecord("CreateTweet")]), CAPTURE, SIGNED_IN, MINE)

    assert.deepStrictEqual(rows.activity.actions, [{
      accountId: ACCOUNT,
      captureId: CAPTURE,
      record: 0,
      kind: "reply",
      xPostId: XPostId.make("2130361565185044645"),
      xUserId: null,
      text: "ogutu umin vam",
      madePostId: XPostId.make("2130565056037908645"),
      at: AT
    }])
  })

  it("an unfollow: an action, and no longer following the person", () => {
    const rows = accountRows(
      readOf([responseRecord("/1.1/friendships/destroy.json")]),
      CAPTURE,
      SIGNED_IN,
      MINE
    )

    assert.deepStrictEqual(
      [rows.activity.actions.map((action) => [action.kind, action.xUserId]), rows.relationships],
      [
        [["unfollow", "1518379258483830949"]],
        [{
          accountId: ACCOUNT,
          xUserId: "1518379258483830949",
          relationship: { following: false, followedBy: false },
          seenAt: AT
        }]
      ]
    )
  })

  it("a search: its query and tab", () => {
    const rows = accountRows(readOf([responseRecord("SearchTimeline")]), CAPTURE, SIGNED_IN, MINE)

    assert.deepStrictEqual(rows.activity.searches, [{
      accountId: ACCOUNT,
      captureId: CAPTURE,
      record: 0,
      query: "onorog etena",
      product: "Top",
      at: AT
    }])
  })

  it("notifications of likes: each person who liked the post, when X says", () => {
    const rows = accountRows(readOf([responseRecord("NotificationsTimeline")]), CAPTURE, SIGNED_IN, MINE)

    assert.deepStrictEqual(
      [rows.engagement.notifications.length, rows.engagement.interactions],
      [
        4,
        ["1561865802351636645", "1720591687484436645"].map((xUserId) => ({
          accountId: ACCOUNT,
          xUserId,
          kind: "liked",
          xPostId: "2129918210475028645",
          at: DateTime.makeUnsafe("2026-12-07T17:24:32.267Z")
        }))
      ]
    )
  })

  it("\"Not interested\" chosen in a post's menu: an action on that post, not a click", () => {
    const rows = accountRows(readOf(browsingRecords("ui")), CAPTURE, SIGNED_IN, MINE)

    assert.deepStrictEqual(
      rows.activity.actions.map((action) => [action.kind, action.xPostId, action.record]),
      [["notInterested", "2130343886193684645", 39]]
    )
  })

  it("videos played: how far each was watched", () => {
    const rows = accountRows(readOf(browsingRecords("ui")), CAPTURE, SIGNED_IN, MINE)

    assert.deepStrictEqual(
      rows.activity.watches.slice(0, 2).map(({ durationS, ended, furthestS, plays, xPostId }) => ({
        xPostId,
        plays,
        furthestS,
        durationS,
        ended
      })),
      [
        { xPostId: XPostId.make("2130192241132564645"), plays: 1, furthestS: 4, durationS: 30, ended: false },
        { xPostId: XPostId.make("2130362907362324645"), plays: 1, furthestS: 1, durationS: 147, ended: false }
      ]
    )
  })

  it("pages opened more than ten minutes apart: two sessions", () => {
    const start = Date.UTC(2026, 11, 9, 9)
    const minute = 60_000
    const nav = (at: number) => ({
      kind: "nav" as const,
      how: "pushState",
      url: "https://x.com/home",
      capturedAt: at,
      viewerId: VIEWER.id
    })

    const rows = accountRows(
      readOf([nav(start), nav(start + 5 * minute), nav(start + 30 * minute)]),
      CAPTURE,
      SIGNED_IN,
      MINE
    )

    assert.deepStrictEqual(rows.activity.sessions, [
      {
        accountId: ACCOUNT,
        captureId: CAPTURE,
        startedAt: DateTime.makeUnsafe(start),
        endedAt: DateTime.makeUnsafe(start + 5 * minute),
        pages: 2,
        read: 0,
        engaged: 0
      },
      {
        accountId: ACCOUNT,
        captureId: CAPTURE,
        startedAt: DateTime.makeUnsafe(start + 30 * minute),
        endedAt: DateTime.makeUnsafe(start + 30 * minute),
        pages: 1,
        read: 0,
        engaged: 0
      }
    ])
  })

  it("analytics of the signed-in account: one row per post", () => {
    const rows = accountRows(readOf([responseRecord("contentPageQuery")]), CAPTURE, SIGNED_IN, MINE)

    assert.strictEqual(rows.analytics.posts.length, 17)
  })

  it("an X account the user hasn't added: nothing about an account", () => {
    const read = readOf([
      responseRecord("contentPageQuery"),
      responseRecord("CreateTweet"),
      responseRecord("NotificationsTimeline"),
      ...browsingRecords("seen")
    ])

    const rows = accountRows(read, CAPTURE, new Map(), MINE)

    assert.deepStrictEqual(
      [
        rows.served,
        rows.relationships,
        rows.activity.actions,
        rows.activity.views,
        rows.activity.sessions,
        rows.engagement.notifications,
        rows.analytics.posts
      ],
      [[], [], [], [], [], [], []]
    )
  })

  it("replies to one of the user's accounts by others: who replied, to which post", () => {
    const threadAuthor = [{ id: ACCOUNT, xUserId: XUserId.make("25161893"), verified: false }]

    const rows = accountRows(readOf([responseRecord("TweetDetail")]), CAPTURE, new Map(), threadAuthor)

    assert.deepStrictEqual(
      rows.engagement.interactions.map(({ kind, xPostId, xUserId }) => [kind, xUserId, xPostId]),
      [
        ["replied", "956315678934036645", "2130484730922004645"],
        ["replied", "1487938677769236645", "2130484730922004645"]
      ]
    )
  })

  it("posts mentioning one of the user's accounts: who mentioned it, in which post", () => {
    const mentioned = [{ id: ACCOUNT, xUserId: XUserId.make("1492649720022036645"), verified: false }]

    const rows = accountRows(readOf([responseRecord("TweetDetail")]), CAPTURE, new Map(), mentioned)

    assert.deepStrictEqual(
      rows.engagement.interactions.map(({ kind, xPostId, xUserId }) => [kind, xUserId, xPostId]),
      [
        ["mentioned", "25161893", "2130484730922004645"],
        ["mentioned", "956315678934036645", "2130496177177620645"],
        ["mentioned", "25161893", "2130497188004884645"],
        ["mentioned", "1487938677769236645", "2130535343588372645"]
      ]
    )
  })

  it("a post quoting one of the user's accounts' posts: who quoted it", () => {
    const quoted = [{ id: ACCOUNT, xUserId: XUserId.make("1974625581270036645"), verified: false }]

    const rows = accountRows(readOf([responseRecord("HomeTimeline")]), CAPTURE, new Map(), quoted)

    assert.deepStrictEqual(
      rows.engagement.interactions.map(({ kind, xPostId, xUserId }) => [kind, xUserId, xPostId]),
      [["quoted", "1206000918332436645", "2130349888242708645"]]
    )
  })

  it("a verified account's own posts with images: their images to copy", () => {
    const threadAuthor = [{ id: ACCOUNT, xUserId: XUserId.make("25161893"), verified: true }]

    const rows = accountRows(readOf([responseRecord("TweetDetail")]), CAPTURE, new Map(), threadAuthor)

    assert.deepStrictEqual(rows.ownMedia.map((post) => post.id), [
      "2130484730922004645",
      "2130484735116308645",
      "2130484735120502949",
      "2130484739310612645"
    ])
  })

  it("an unverified account's posts with images: none copied", () => {
    const threadAuthor = [{ id: ACCOUNT, xUserId: XUserId.make("25161893"), verified: false }]

    const rows = accountRows(readOf([responseRecord("TweetDetail")]), CAPTURE, new Map(), threadAuthor)

    assert.deepStrictEqual(rows.ownMedia, [])
  })
})
