import { assert, describe, it } from "@effect/vitest"
import type { XUserId } from "@envoyos/tide-domain/Ids"
import { PostCard } from "@envoyos/tide-domain/library/PostCard"
import { MemoryEntry } from "@envoyos/tide-domain/memory/Memory"
import { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { MemoryList } from "@envoyos/tide-domain/tools/MemoryTools"
import { PeopleSearch, PostsSince } from "@envoyos/tide-domain/tools/ReadTools"
import { shortMemory, shortPerson, shortPost, shortSuggestion } from "@envoyos/tide-domain/tools/Shapes"
import { SuggestionsList } from "@envoyos/tide-domain/tools/SuggestionTools"
import { XUser } from "@envoyos/tide-domain/x/XUser"
import * as Schema from "effect/Schema"
import { ownerFact } from "../../fixtures/Memory.ts"
import { plainPost } from "../../fixtures/Posts.ts"
import { proposedPost } from "../../fixtures/Suggestions.ts"

const person = XUser.make({
  id: "12" as XUserId,
  handle: "sample123",
  name: "Sample",
  bio: "Builds things",
  location: "Earth",
  website: null,
  avatarUrl: null,
  bannerUrl: null,
  verified: true,
  verifiedType: null,
  protected: false,
  joinedAt: null,
  followers: 10,
  following: 2,
  posts: 3,
  likes: null,
  pinnedPostIds: []
})
const card = PostCard.make({ post: plainPost({ text: "Q&amp;A &lt;3" }), author: person, quoted: null })

type Encodable = Schema.Top & { readonly EncodingServices: never }

const encodePage = (tool: { readonly successSchema: Encodable }, items: ReadonlyArray<unknown>) =>
  Schema.encodeUnknownSync(Schema.toCodecJson(tool.successSchema))({ items, nextPageToken: null }) as {
    readonly items: unknown
  }
const encodeItems = (schema: Encodable, items: ReadonlyArray<unknown>) =>
  Schema.encodeUnknownSync(Schema.toCodecJson(Schema.Array(schema)))(items)

describe("ListOf", () => {
  it.each(
    [
      ["tide_people_search", PeopleSearch, XUser, person, shortPerson(person)],
      ["tide_memory_list", MemoryList, MemoryEntry, ownerFact(), shortMemory(ownerFact(), null)],
      [
        "tide_suggestions_list",
        SuggestionsList,
        Suggestion,
        proposedPost(),
        shortSuggestion(proposedPost(), "sample123")
      ],
      [
        "tide_posts_since",
        PostsSince,
        PostCard,
        card,
        { post: shortPost(card), source: "home", ageMinutes: 5, suggestion: null, window: false }
      ]
    ] as const
  )("%s keeps a full item whole and a short one short", (_name, tool, full, fullItem, shortItem) => {
    assert.deepStrictEqual(encodePage(tool, [fullItem]).items, encodeItems(full, [fullItem]))
    assert.deepStrictEqual(encodePage(tool, [shortItem]).items, [shortItem])
  })
})

describe("shortPost", () => {
  it("reads X's escaped text as people do", () => {
    const quoting = PostCard.make({ ...card, quoted: { post: plainPost({ text: "a &gt; b" }), author: null } })

    assert.strictEqual(shortPost(quoting).text, "Q&A <3")
    assert.strictEqual(shortPost(quoting).quoting, "a > b")
  })
})
