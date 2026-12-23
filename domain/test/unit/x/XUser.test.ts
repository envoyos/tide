import { assert, describe, it } from "@effect/vitest"
import { XUser } from "@envoyos/tide-domain/x/XUser"
import * as Schema from "effect/Schema"

// A made-up profile.
const profile = {
  id: "1000000000000000042",
  handle: "sample_show",
  name: "Sample Show",
  bio: null,
  location: null,
  website: null,
  avatarUrl: null,
  bannerUrl: null,
  verified: false,
  verifiedType: null,
  protected: false,
  joinedAt: null,
  followers: 27,
  following: 76,
  posts: 65,
  likes: null,
  pinnedPostIds: []
}

describe("XUser", () => {
  it("an affiliation decodes as kept", () => {
    const affiliate = {
      label: "Sample Labs",
      imageUrl: "https://pbs.twimg.com/a_bigger.jpg",
      url: "https://x.com/samplelabs"
    }

    const user = Schema.decodeUnknownSync(Schema.toCodecJson(XUser))({ ...profile, affiliate })

    assert.deepStrictEqual(user.affiliate, affiliate)
  })
})
