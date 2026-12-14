import { assert, describe, it } from "@effect/vitest"
import { draftOfAngle } from "@envoyos/tide-domain/ask/Angles"

describe("draftOfAngle", () => {
  it("cuts a long reply's angle before an emoji it would split", () => {
    const text = `${"a".repeat(279)}🚀 and more`
    const draft = draftOfAngle({ kind: "reply", text, why: "Adds a number" })

    assert.deepStrictEqual(draft, { kind: "reply", angle: "a".repeat(279), text })
  })
})
