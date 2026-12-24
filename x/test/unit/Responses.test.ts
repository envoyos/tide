import { assert, describe, it } from "@effect/vitest"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { parseResponse } from "@envoyos/tide-x/Responses"
import { responseFixture, type Shape } from "../utils/Fixtures.ts"

describe("parseResponse", () => {
  it.each(
    [
      ["older", "HomeTimeline", { surface: "forYou", posts: 8, users: 8, entries: 5 }],
      ["older", "HomeLatestTimeline", { surface: "following", posts: 5, users: 5, entries: 5 }],
      ["older", "TweetDetail", { surface: "post", posts: 10, users: 6, entries: 10 }],
      ["older", "SearchTimeline", { surface: "search", posts: 9, users: 7, entries: 6 }],
      ["older", "Bookmarks", { surface: "bookmarks", posts: 1, users: 1, entries: 1 }],
      ["older", "UserOriginalsTimeline", { surface: "profile", posts: 5, users: 4, entries: 5 }],
      ["older", "UserRepliesTimeline", { surface: "profile", posts: 12, users: 5, entries: 12 }],
      ["older", "UserRepostsTimeline", { surface: "profile", posts: 12, users: 5, entries: 6 }],
      ["older", "UserByScreenName", { surface: "profile", posts: 0, users: 1, entries: 0 }],
      ["older", "UsersByRestIds", { surface: "profile", posts: 0, users: 1, entries: 0 }],
      ["older", "BlueVerifiedFollowers", { surface: "profile", posts: 0, users: 6, entries: 0 }],
      ["older", "FollowersYouKnow", { surface: "profile", posts: 0, users: 6, entries: 0 }],
      ["older", "SidebarUserRecommendations", { surface: "other", posts: 0, users: 3, entries: 0 }],
      ["older", "NotificationsTimeline", { surface: "notifications", posts: 5, users: 7, entries: 1 }],
      ["older", "ExplorePage", { surface: "explore", posts: 1, users: 1, entries: 0 }],
      ["older", "CreateTweet", { surface: "other", posts: 0, users: 1, entries: 0 }],
      ["current", "HomeTimeline", { surface: "forYou", posts: 6, users: 6, entries: 5 }],
      ["current", "TweetDetail", { surface: "post", posts: 10, users: 7, entries: 10 }],
      ["current", "TweetResultByRestId", { surface: "post", posts: 1, users: 1, entries: 0 }],
      ["current", "UserOriginalsTimeline", { surface: "profile", posts: 8, users: 5, entries: 6 }],
      ["current", "UserByScreenName", { surface: "profile", posts: 0, users: 1, entries: 0 }],
      ["current", "NotificationsTimeline", { surface: "notifications", posts: 2, users: 9, entries: 0 }],
      ["current", "contentPageQuery", { surface: "other", posts: 31, users: 1, entries: 0 }]
    ] as const
  )("%s %s, a real response: every post, person and entry, nothing failed", (shape, operation, expected) => {
    const parsed = parseResponse(operation, responseFixture(operation, 1, shape))

    assert.deepStrictEqual(
      {
        surface: parsed.surface,
        posts: parsed.posts.length,
        users: parsed.users.length,
        entries: parsed.entries.length,
        failures: parsed.failures
      },
      { ...expected, failures: [] }
    )
  })

  it.each<[Shape, Array<[number, string, boolean]>]>([
    ["older", [
      [1, "2130386563236884645", false],
      [2, "2130039727850516645", false],
      [3, "2130550183035924645", false],
      [4, "2130431152882708645", false],
      [5, "2130205130228756645", false]
    ]],
    ["current", [
      [1, "2131046285317238949", false],
      [2, "2130827627856916645", true],
      [3, "2131253588792438949", false],
      [4, "2130994842174484645", false],
      [5, "2131010340131958949", false]
    ]]
  ])("%s: a feed's entries in the order X served them, an ad marked", (shape, expected) => {
    const parsed = parseResponse("HomeTimeline", responseFixture("HomeTimeline", 1, shape))

    assert.deepStrictEqual(
      parsed.entries.map((entry): [number, string, boolean] => [entry.position, entry.postId, entry.promoted]),
      expected
    )
  })

  it.each(
    [
      [
        "older",
        "HomeTimeline",
        {
          type: "TimelineAddEntries",
          entries: [{
            entryId: "promoted-tweet-1",
            content: {
              itemContent: {
                tweet_results: { result: { rest_id: "2130205130228756645" } },
                promotedMetadata: {},
                socialContext: { text: "Liked by someone" }
              }
            }
          }]
        },
        { promoted: true, socialContext: "Liked by someone" }
      ],
      [
        "current",
        "UserOriginalsTimeline",
        {
          __typename: "TimelineAddEntries",
          entries: [{
            entry_id: "tweet-1",
            content: {
              content: {
                tweet_results: { result: { rest_id: "2130205130228756645" } },
                social_context: { text: "Pinned" }
              }
            }
          }]
        },
        { promoted: false, socialContext: "Pinned" }
      ]
    ] as const
  )("%s: an ad and the line X shows above a post", (_shape, operation, instruction, expected) => {
    const entries = parseResponse(operation, { data: { instructions: [instruction] } }).entries

    assert.deepStrictEqual(entries, [{ postId: "2130205130228756645" as XPostId, position: 1, ...expected }])
  })

  it("an analytics page's post in X's current shape: by the account signed in, its organic counts, quotes unknown", () => {
    const parsed = parseResponse("contentPageQuery", responseFixture("contentPageQuery", 1, "current"))
    const first = parsed.posts.find(({ post }) => post.id === "2131071962842132645")

    assert.deepStrictEqual(
      [first?.post.authorId, first?.post.counts, first?.unknownCounts, first?.state],
      [
        "1000000000000000001",
        { views: 148, likes: 7, replies: 0, reposts: 1, quotes: 0, bookmarks: 0 },
        ["quotes"],
        null
      ]
    )
  })

  it("a post's page in X's current shape, its post in the thread and slim beside it: one post, the fuller copy's", () => {
    const parsed = parseResponse("TweetDetail", responseFixture("TweetDetail", 1, "current"))
    const focal = parsed.posts.filter(({ post }) => post.id === "2131076928898068645")

    assert.deepStrictEqual(
      focal.map(({ post }) => [post.media.length, post.counts.bookmarks, post.conversationId, post.lang]),
      [[10, 24, "2131076928898068645", "en"]]
    )
  })

  it("a response holding a timeline with no entries: a timeline, nothing failed", () => {
    const parsed = parseResponse("HomeTimeline", {
      data: { home: { home_timeline_urt: { instructions: [{ type: "TimelineTerminateTimeline" }] } } }
    })

    assert.deepStrictEqual([parsed.timeline, parsed.posts, parsed.failures], [true, [], []])
  })

  it("a response with no timeline, post or person: not a timeline", () => {
    assert.isFalse(parseResponse("HomeTimeline", { data: { home: { renamed_timeline: {} } } }).timeline)
  })

  it("a post that is only a reference (an empty legacy): not read, not a failure", () => {
    const body = { data: { __typename: "Tweet", rest_id: "1", legacy: {} } }

    const parsed = parseResponse("HomeTimeline", body)

    assert.deepStrictEqual([parsed.posts, parsed.failures], [[], []])
  })

  it("a post that no longer fits: a failure with its path, and the rest still read", () => {
    const body = {
      data: {
        items: [
          {
            tweet_results: {
              result: {
                __typename: "Tweet",
                rest_id: "1",
                legacy: { full_text: "no counts", created_at: "Wed Dec 09 10:00:00 +0000 2026" }
              }
            }
          },
          responseFixture("UserByScreenName")
        ]
      }
    }

    const parsed = parseResponse("UserByScreenName", body)

    assert.deepStrictEqual(
      { users: parsed.users.length, paths: parsed.failures.map((failure) => failure.path) },
      { users: 1, paths: ["data.items[0].tweet_results.result"] }
    )
  })
})
