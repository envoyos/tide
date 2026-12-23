import { assert, describe, it } from "@effect/vitest"
import type { XUserId } from "@envoyos/tide-domain/Ids"
import { RawUser } from "@envoyos/tide-x/Raw"
import { parseUser } from "@envoyos/tide-x/Users"
import * as DateTime from "effect/DateTime"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import { responseFixture } from "../utils/Fixtures.ts"

// A made-up person: every id, name and link here is synthetic.
const person = {
  rest_id: "1000000000000000042",
  core: { screen_name: "sample_show", name: "Sample Show", created_at: "Thu Jun 18 09:40:15 +0000 2026" },
  avatar: { image_url: "https://pbs.twimg.com/profile_images/1/sample_normal.jpg" },
  profile_bio: {
    description: "Talks with people who build things.",
    entities: {
      url: { urls: [{ url: "https://t.co/abc", expanded_url: "https://example.com/show", indices: [0, 23] }] }
    }
  },
  location: { location: "" },
  relationship_counts: { followers: 27, following: 76 },
  tweet_counts: { tweets: 65 },
  action_counts: { favorites_count: 221 },
  is_blue_verified: false,
  privacy: { protected: false },
  relationship_perspectives: { following: true, followed_by: true }
}

const decode = Schema.decodeUnknownSync(RawUser)

describe("parseUser", () => {
  it("a profile as X sends it since 2026-12-11: verified, joined and affiliate read where X moved them", () => {
    const body = responseFixture("UserByScreenName", 2, "current") as {
      data: { user_result_by_screen_name: { result: unknown } }
    }

    const parsed = Result.getOrThrow(parseUser(decode(body.data.user_result_by_screen_name.result)))

    assert.deepStrictEqual(
      parsed && { verified: parsed.user.verified, joinedAt: parsed.user.joinedAt, affiliate: parsed.user.affiliate },
      {
        verified: true,
        joinedAt: DateTime.makeUnsafe("2009-04-27T00:00:00.000Z"),
        affiliate: {
          label: "Otorap",
          imageUrl: "https://pbs.twimg.com/profile_images/1890459435009044645/Zz3IdB9O_bigger.jpg",
          url: "https://x.com/Azedik"
        }
      }
    )
  })

  it("X's current shape: profile, counts and how they stand towards the account", () => {
    const parsed = Result.getOrThrow(parseUser(decode(person)))

    assert.deepStrictEqual(parsed && { ...parsed.user, relationship: parsed.relationship }, {
      id: "1000000000000000042" as XUserId,
      handle: "sample_show",
      name: "Sample Show",
      bio: "Talks with people who build things.",
      location: null,
      website: "https://example.com/show",
      avatarUrl: "https://pbs.twimg.com/profile_images/1/sample_normal.jpg",
      bannerUrl: null,
      verified: false,
      verifiedType: null,
      affiliate: null,
      protected: false,
      joinedAt: DateTime.makeUnsafe("2026-06-18T09:40:15.000Z"),
      followers: 27,
      following: 76,
      posts: 65,
      likes: 221,
      pinnedPostIds: [],
      relationship: { following: true, followedBy: true }
    })
  })

  it("X's older shape (legacy): read the same way", () => {
    const parsed = Result.getOrThrow(parseUser(decode({
      rest_id: "1000000000000000043",
      legacy: {
        screen_name: "older",
        name: "Older",
        followers_count: 10,
        friends_count: 3,
        statuses_count: 7,
        following: false,
        followed_by: true
      }
    })))

    assert.deepStrictEqual(
      parsed &&
        [parsed.user.handle, parsed.user.followers, parsed.user.following, parsed.user.posts, parsed.relationship],
      ["older", 10, 3, 7, { following: false, followedBy: true }]
    )
  })

  it("a reference without a profile: nothing", () => {
    assert.deepStrictEqual(parseUser(decode({ rest_id: "1000000000000000043" })), Result.succeed(undefined))
  })

  it("without perspectives: no relationship", () => {
    const { relationship_perspectives: _, ...rest } = person

    assert.strictEqual(Result.getOrThrow(parseUser(decode(rest)))?.relationship, null)
  })

  it("an affiliation: the organisation's name, badge and profile on x.com", () => {
    const parsed = Result.getOrThrow(parseUser(decode({
      ...person,
      affiliates_highlighted_label: {
        label: {
          badge: { url: "https://pbs.twimg.com/profile_images/2/sample_bigger.jpg" },
          description: "Sample Labs",
          url: { url: "https://twitter.com/samplelabs", urlType: "DeepLink" },
          userLabelDisplayType: "Badge",
          userLabelType: "BusinessLabel"
        }
      }
    })))

    assert.deepStrictEqual(parsed?.user.affiliate, {
      label: "Sample Labs",
      imageUrl: "https://pbs.twimg.com/profile_images/2/sample_bigger.jpg",
      url: "https://x.com/samplelabs"
    })
  })

  it("X's empty label: no affiliation", () => {
    const parsed = Result.getOrThrow(parseUser(decode({ ...person, affiliates_highlighted_label: {} })))

    assert.strictEqual(parsed?.user.affiliate, null)
  })
})

describe("parseUser, a slim copy", () => {
  it("a profile with only its handle and avatar (an analytics page's account): what it lacks is named unknown", () => {
    const parsed = parseUser({
      rest_id: "1000000000000000001",
      core: { screen_name: "sample123", name: "Morgan" },
      avatar: { image_url: "https://pbs.twimg.com/profile_images/1/a.jpg" }
    } as unknown as RawUser)

    assert.deepStrictEqual(Result.getOrThrow(parsed)?.unknown, [
      "verified",
      "verifiedType",
      "affiliate",
      "protected",
      "followers",
      "following",
      "posts",
      "likes",
      "bio",
      "website",
      "location",
      "bannerUrl",
      "joinedAt",
      "pinnedPostIds"
    ])
  })
})
