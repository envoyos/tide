import { assert, describe, it } from "@effect/vitest"
import { fateOf, storedRecordsOf } from "../../../../src/modules/capture/BatchRecords.ts"

const STAMP = { capturedAt: 1, viewerId: "1", extensionVersion: "0.1.0", recordVersion: 1 }
const DM = "https://x.com/messages/111-222"

const response = (pageUrl: string) => ({
  ...STAMP,
  kind: "response",
  operation: "UsersByRestIds",
  method: "GET",
  status: 200,
  body: "{}",
  pageUrl,
  path: "/i/api/graphql/q/UsersByRestIds"
})
const opened = (url: string) => ({ ...STAMP, kind: "nav", url, how: "pushState" })
const clicked = (pageUrl: string, href: string) => ({
  ...STAMP,
  kind: "ui",
  action: "link:internal",
  at: 1,
  pageUrl,
  target: { role: "a", href }
})
const seen = (pageUrl: string) => ({ ...STAMP, kind: "seen", posts: [{ postId: "1", dwellMs: 600, at: 1, pageUrl }] })

describe("fateOf", () => {
  it.each([
    ["a response on a conversation", response(DM)],
    ["a conversation opened", opened(DM)],
    ["a conversation opened, its path in capitals", opened("https://x.com/Messages/111-222")],
    [
      "a link to a conversation clicked",
      clicked("https://x.com/sample123", "https://x.com/messages/compose?recipient_id=2")
    ],
    ["a post seen on a conversation", seen(DM)],
    ["a page that can't be read", { ...opened(DM), url: 42 }]
  ])("%s: refused", (_name, raw) => {
    assert.strictEqual(fateOf(raw)._tag, "Refused")
  })

  it.each([
    ["a response on a profile", response("https://x.com/sample123")],
    ["a profile opened", opened("https://x.com/sample123")],
    ["a post seen on the home feed", seen("https://x.com/home")]
  ])("%s: kept", (_name, raw) => {
    assert.strictEqual(fateOf(raw)._tag, "Kept")
  })
})

describe("storedRecordsOf", () => {
  it("a batch stored before private pages were refused: those records are never read", () => {
    const stored = storedRecordsOf([opened(DM), opened("https://x.com/home")])

    assert.deepStrictEqual(stored.records.map(({ index }) => index), [1])
    assert.deepStrictEqual(stored.quarantined, [])
  })
})
