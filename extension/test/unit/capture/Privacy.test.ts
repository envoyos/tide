import { assert, describe, it } from "@effect/vitest"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { PageRecord } from "../../../src/capture/PageRecord.ts"
import { publicPartOf } from "../../../src/capture/Privacy.ts"

const DM = "https://x.com/messages/111-222"
const HOME = "https://x.com/home"

const response = (pageUrl: string): PageRecord => ({
  kind: "response",
  operation: "UsersByRestIds",
  method: "GET",
  status: 200,
  body: "{}",
  pageUrl
})
const seenOn = (...pages: ReadonlyArray<string>): PageRecord => ({
  kind: "seen",
  posts: pages.map((pageUrl, index) => ({ postId: String(index) as XPostId, dwellMs: 600, at: index, pageUrl }))
})

describe("publicPartOf", () => {
  it.each([
    ["a response on a conversation", response(DM)],
    ["a conversation opened", { kind: "nav", url: DM, how: "pushState" }],
    ["a click on a conversation", { kind: "ui", action: "tab:focus", at: 1, pageUrl: DM }],
    [
      "a click on a link to a conversation",
      { kind: "ui", action: "link:internal", at: 1, pageUrl: HOME, target: { href: "https://x.com/messages/compose" } }
    ],
    ["an unknown operation on settings", {
      kind: "unknown",
      operation: "Op",
      method: "GET",
      status: 200,
      bytes: null,
      pagePath: "/settings/account"
    }],
    ["posts seen only on a conversation", seenOn(DM)]
  ] as ReadonlyArray<readonly [string, PageRecord]>)("%s: nothing", (_name, record) => {
    assert.isUndefined(publicPartOf(record))
  })

  it("a response on the home feed: the record as it is", () => {
    const record = response(HOME)
    assert.strictEqual(publicPartOf(record), record)
  })

  it("posts seen on the home feed and on a conversation: only those seen on the feed", () => {
    assert.deepStrictEqual(publicPartOf(seenOn(HOME, DM, HOME)), {
      kind: "seen",
      posts: [
        { postId: "0" as XPostId, dwellMs: 600, at: 0, pageUrl: HOME },
        { postId: "2" as XPostId, dwellMs: 600, at: 2, pageUrl: HOME }
      ]
    })
  })
})
