import { assert, describe, it } from "@effect/vitest"
import { aboutOf, restUsersOf, trendsOf } from "@envoyos/tide-x/Context"
import * as DateTime from "effect/DateTime"
import { responseFixture } from "../utils/Fixtures.ts"

describe("trendsOf", () => {
  it("a sidebar: trends in order, an ad marked, each with the line X shows under it", () => {
    assert.deepStrictEqual(trendsOf(responseFixture("ExploreSidebar")).slice(0, 3), [
      { name: "INI9oZUPEROL", context: "Promoted by Udosefuk Emalevet Ikobez NALo", promoted: true, position: 1 },
      { name: "#ZatafelIsote", context: "Trending in Telif", promoted: false, position: 2 },
      { name: "Gezopit Ginig", context: "Sports · Trending", promoted: false, position: 3 }
    ])
  })

  it("the explore page: an organic trend's domain and a news trend's social context", () => {
    assert.deepStrictEqual(trendsOf(responseFixture("ExplorePage")).map((trend) => trend.context), [
      "Trending now · News · 207 posts",
      "1 day ago · Entertainment · 9.9K posts",
      "2 days ago · Other · 41K posts",
      "Sports · Trending",
      "Trending in Telif",
      "Technology · Trending",
      "Trending in Telif"
    ])
  })
})

describe("aboutOf", () => {
  it("a real response: where it's based, its handle's changes and since when verified", () => {
    assert.deepStrictEqual(aboutOf(responseFixture("AboutAccountQuery")), {
      userId: "2032970027631636645",
      basedIn: "Erulil",
      source: "Varoli App Store",
      handleChanges: 1,
      lastHandleChange: DateTime.makeUnsafe("2026-03-15T00:00:00.000Z"),
      verifiedSince: DateTime.makeUnsafe("2026-04-09T00:00:00.000Z")
    } as never)
  })

  it("a response without it: nothing", () => {
    assert.strictEqual(aboutOf({ data: {} }), undefined)
  })
})

describe("restUsersOf", () => {
  it("a real list of people, with how they stand towards the account", () => {
    const people = restUsersOf(responseFixture("/1.1/friends/following/list.json"))

    assert.deepStrictEqual(
      [people.length, people[0]?.user.handle, people[0]?.relationship],
      [3, "0anorEM", { following: true, followedBy: true }]
    )
  })

  it("a v1 user: verified from its own field, and no affiliation it doesn't hold", () => {
    const [person] = restUsersOf(responseFixture("/1.1/friends/following/list.json"))

    assert.deepStrictEqual(
      [person?.user.verified, person?.user.protected, person?.unknown],
      [true, false, [
        "affiliate"
      ]]
    )
  })

  it("recommendations, one with no location (X's null): every person", () => {
    const people = restUsersOf(responseFixture("/1.1/users/recommendations.json"))

    assert.deepStrictEqual(people.map(({ user }) => [user.handle, user.location]), [
      ["izogedurel", "Oruvub"],
      ["okigenafibe", null],
      ["Umirababutu", "Enifi, Dogoz"]
    ])
  })
})
