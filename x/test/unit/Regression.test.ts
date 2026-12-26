// Synthetic regressions for the parser's review fixes. Every id, name and date here is made up.
import { assert, describe, it } from "@effect/vitest"
import { actionFailureOf, actionOf } from "@envoyos/tide-x/Actions"
import { readRestUsers } from "@envoyos/tide-x/Context"
import { notificationsOf } from "@envoyos/tide-x/Notifications"
import { captureRule, surfaceOf } from "@envoyos/tide-x/Operations"
import { parseResponse } from "@envoyos/tide-x/Responses"

const AUTHOR = { user_results: { result: { rest_id: "100" } } }

const post = (id: string, legacy: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  __typename: "Tweet",
  rest_id: id,
  core: AUTHOR,
  legacy: {
    full_text: "a post",
    created_at: "Wed Dec 09 10:00:00 +0000 2026",
    favorite_count: 1,
    reply_count: 0,
    retweet_count: 0,
    quote_count: 0,
    bookmark_count: 0,
    ...legacy
  },
  ...extra
})

const v1User = (id: string, fields: Record<string, unknown> = {}) => ({
  id_str: id,
  screen_name: `person${id}`,
  name: `Person ${id}`,
  location: null,
  description: null,
  profile_banner_url: null,
  followers_count: 1,
  friends_count: 1,
  statuses_count: 1,
  following: false,
  followed_by: false,
  ...fields
})

describe("operation names that are prototype keys", () => {
  it.each(["constructor", "toString", "__proto__", "valueOf", "hasOwnProperty"])("%s is dropped", (operation) => {
    assert.deepStrictEqual([captureRule(operation), surfaceOf(operation)], ["dropped", "other"])
  })

  it("a notification icon named after a prototype key is other", () => {
    const body = {
      __typename: "TimelineNotification",
      id: "n1",
      icon: "constructor",
      timestamp_ms: "1765274400000"
    }
    assert.strictEqual(notificationsOf(body)[0]?.kind, "other")
  })
})

describe("X's newer action names", () => {
  it.each(
    [
      ["BookmarkAdd", "bookmark", { tweetId: "7" }],
      ["BookmarkDelete", "unbookmark", { tweetId: "7" }],
      ["retweetButtonUnretweetMutation", "unrepost", { sourceTweetId: "7" }],
      ["likeButtonControlUnfavoriteMutation", "unlike", { tweet_id: "7" }],
      ["deleteTweetMutation", "deletePost", { tweet_id: "7" }],
      ["shareButtonCreateShareLinkMutation", "share", { url: "https://x.com/someone/status/7" }]
    ] as const
  )("%s reads as a %s of the post", (operation, kind, variables) => {
    const response = { operation, variables, body: {} }
    assert.deepStrictEqual(
      [actionOf(response)?.kind, actionOf(response)?.postId, actionFailureOf(response)],
      [kind, "7", undefined]
    )
  })

  it("a long post created under its newer name keeps the post X answered with", () => {
    const response = {
      operation: "createTweetNoteTweetMutation",
      variables: { tweet_text: "a long post" },
      body: { data: { notetweet_create: { tweet_results: { result: post("7") } } } }
    }
    assert.deepStrictEqual(
      [actionOf(response)?.kind, actionOf(response)?.created?.post.id, actionFailureOf(response)],
      ["post", "7", undefined]
    )
  })

  it("a newer action whose request names no post is a failure", () => {
    assert.strictEqual(
      actionFailureOf({ operation: "BookmarkAdd", variables: { postRestId: "7" }, body: {} })?.path,
      "variables"
    )
  })
})

describe("posts X serves in part", () => {
  const note = (result: Record<string, unknown>) => ({ note_tweet: { note_tweet_results: { result } } })
  // The mention has no `indices`, as in the notes X serves without their text.
  const slim = post(
    "1",
    { full_text: "a long…" },
    note({ entity_set: { user_mentions: [{ screen_name: "someone" }] } })
  )
  const full = post("1", { full_text: "a long…" }, note({ text: "a long post, whole" }))

  it("a long post without its long text is read by its short one", () => {
    const parsed = parseResponse("HomeTimeline", [slim])
    assert.deepStrictEqual([parsed.posts.map(({ post }) => post.text), parsed.failures], [["a long…"], []])
  })

  it.each([["first", [slim, full]], ["last", [full, slim]]] as const)(
    "the long text wins when the copy without it comes %s",
    (_, copies) => {
      assert.deepStrictEqual(
        parseResponse("HomeTimeline", copies).posts.map(({ post }) => [post.text, post.isLong]),
        [["a long post, whole", true]]
      )
    }
  )

  it("a long text that isn't text is a failure", () => {
    assert.lengthOf(parseResponse("HomeTimeline", [post("1", {}, note({ text: 5 }))]).failures, 1)
  })

  it("a replied-to post with neither id nor text is neither a post nor a failure", () => {
    const stub = { __typename: "Tweet", core: AUTHOR, details: { display_text_range: [0, 9] } }
    const parsed = parseResponse("HomeTimeline", [post("1", {}, { reply_to_results: { result: stub } })])
    assert.deepStrictEqual([parsed.posts.map(({ post }) => post.id), parsed.failures], [["1"], []])
  })
})

describe("follows from X's REST v1", () => {
  it("a person with null fields is followed", () => {
    const action = actionOf({ operation: "/1.1/friendships/create.json", body: v1User("200") })
    assert.deepStrictEqual(
      [action?.kind, action?.personId, action?.person?.user.location, action?.person?.user.bio],
      ["follow", "200", null, null]
    )
  })

  it("an answer without a readable person is a failure", () => {
    const response = { operation: "/1.1/friendships/destroy.json", body: v1User("200", { screen_name: 5 }) }
    assert.deepStrictEqual([actionOf(response), actionFailureOf(response)?.path], [undefined, ""])
  })

  it("a list keeps people with null fields and reports one that doesn't fit", () => {
    const read = readRestUsers({ users: [v1User("1"), v1User("2", { followers_count: "many" }), v1User("3")] })
    assert.deepStrictEqual(
      [read.users.map(({ user }) => user.id), read.failures.map(({ path }) => path)],
      [["1", "3"], ["users[1]"]]
    )
  })
})

describe("dates that aren't dates", () => {
  const poll = (end: string) => ({
    card: {
      legacy: {
        name: "poll2choice_text_only",
        binding_values: [
          { key: "choice1_label", value: { string_value: "yes" } },
          { key: "choice2_label", value: { string_value: "no" } },
          { key: "end_datetime_utc", value: { string_value: end } }
        ]
      }
    }
  })

  it("a poll with an unreadable end still parses, beside its neighbor", () => {
    const parsed = parseResponse("HomeTimeline", [post("1", {}, poll("not a date")), post("2")])
    assert.deepStrictEqual(
      [parsed.posts.map(({ post }) => [post.id, post.poll?.endsAt ?? null]), parsed.failures],
      [[["1", null], ["2", null]], []]
    )
  })

  it("an article published out of range has no date", () => {
    const article = {
      article: {
        article_results: { result: { rest_id: "9", title: "t", metadata: { first_published_at_secs: 1e20 } } }
      }
    }
    const parsed = parseResponse("HomeTimeline", [post("1", {}, article)])
    assert.deepStrictEqual(parsed.posts.map(({ post }) => post.article?.publishedAt), [null])
  })

  it("a post created out of range is its own failure", () => {
    const current = {
      __typename: "Tweet",
      rest_id: "1",
      core: AUTHOR,
      details: { full_text: "a post", created_at_ms: 1e20 },
      counts: { favorite_count: 0, reply_count: 0, retweet_count: 0, quote_count: 0, bookmark_count: 0 }
    }
    const parsed = parseResponse("HomeTimeline", { a: current, b: post("2") })
    assert.deepStrictEqual(
      [parsed.posts.map(({ post }) => post.id), parsed.failures.map(({ path }) => path)],
      [["2"], ["a"]]
    )
  })
})

describe("a post served twice in one response", () => {
  const photo = { type: "photo", media_key: "3_1", media_url_https: "https://pbs.twimg.com/media/a.jpg" }
  const full = post("1", {
    lang: "en",
    conversation_id_str: "1",
    bookmark_count: 24,
    extended_entities: { media: [photo] }
  })
  const { bookmark_count: _, ...slimLegacy } = post("1").legacy
  const slim = { ...post("1"), legacy: slimLegacy }

  it("keeps the fuller copy's media, bookmarks, conversation and language", () => {
    const parsed = parseResponse("TweetDetail", { thread: [full], data: { tweet_result_by_rest_id: slim } })
    const kept = parsed.posts[0]
    assert.deepStrictEqual(
      [
        parsed.posts.length,
        kept?.post.media.length,
        kept?.post.counts.bookmarks,
        kept?.post.conversationId,
        kept?.post.lang,
        kept?.unknownCounts
      ],
      [1, 1, 24, "1", "en", undefined]
    )
  })

  it("a copy alone without a bookmark count doesn't know it", () => {
    assert.deepStrictEqual(parseResponse("TweetDetail", slim).posts[0]?.unknownCounts, ["bookmarks"])
  })
})
