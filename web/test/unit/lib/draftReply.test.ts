import { assert, describe, it } from "@effect/vitest"
import { AccountId, XPostId } from "@envoyos/tide-domain/Ids"
import { charactersLeft, replyingAs, replyInput } from "../../../src/lib/draftReply.ts"

const MINE = AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8h1")
const POST = XPostId.make("1860000000000010001")
const OTHER = AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8h2")

describe("replyInput", () => {
  it("a reply to the post, its text trimmed as the angle", () => {
    assert.deepStrictEqual(replyInput({ account: MINE, text: "  Same here.\n" }, POST), {
      account: MINE,
      kind: "reply",
      draft: { kind: "reply", angle: "Same here." },
      targetPostId: POST
    })
  })

  it("past 280 characters: the whole text as the ready reply, its start as the angle", () => {
    const text = `${"a".repeat(279)} tail`

    assert.deepStrictEqual(replyInput({ account: MINE, text }, POST).draft, {
      kind: "reply",
      angle: "a".repeat(279),
      text
    })
  })
})

describe("charactersLeft", () => {
  it("counts as X counts, by code point, without the spaces around", () => {
    assert.strictEqual(charactersLeft(" 👋 hi "), 275)
  })

  it("uses the Premium allowance for a long reply with a link", () => {
    assert.strictEqual(charactersLeft("a".repeat(5000) + " https://example.com", 25_000), 19976)
  })

  it("past the limit: negative", () => {
    assert.strictEqual(charactersLeft("a".repeat(290)), -10)
  })
})

describe("replyingAs", () => {
  it("keeps the account picked while it is still offered", () => {
    assert.strictEqual(replyingAs([{ id: MINE }, { id: OTHER }], OTHER, MINE), OTHER)
  })

  it("falls back to the preferred account, then the first, once the picked one is gone", () => {
    assert.deepStrictEqual(
      [replyingAs([{ id: MINE }], OTHER, MINE), replyingAs([{ id: MINE }], OTHER, undefined)],
      [MINE, MINE]
    )
  })
})
