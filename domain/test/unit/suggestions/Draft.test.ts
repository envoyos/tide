import { assert, describe, it } from "@effect/vitest"
import { MediaId } from "@envoyos/tide-domain/Ids"
import { type Draft, mediaCapacity, withMedia } from "@envoyos/tide-domain/suggestions/Draft"

const ids = Array.from({ length: 5 }, (_, n) => MediaId.make(`media_01m9d3xr80f8dr5gymwqvafe6${n}`))
const four = ids.slice(0, 4)
const fifth = ids[4]!

describe("withMedia", () => {
  it.each(
    [
      ["a post's fifth image: refused", { kind: "post", text: "Ship it", media: four }, 0, false],
      [
        "a thread's fifth image on another part: added",
        {
          kind: "thread",
          parts: [{ text: "One", media: four }, { text: "Two" }]
        },
        1,
        true
      ],
      [
        "a thread's fifth image on a full part: refused",
        {
          kind: "thread",
          parts: [{ text: "One", media: four }, { text: "Two" }]
        },
        0,
        false
      ],
      ["a part the thread hasn't: refused", { kind: "thread", parts: [{ text: "One" }, { text: "Two" }] }, 2, false],
      ["a reply: refused", { kind: "reply", angle: "Ask how" }, 0, false]
    ] satisfies ReadonlyArray<readonly [string, Draft, number, boolean]>
  )("%s", (_name, draft, part, added) => {
    assert.strictEqual(withMedia(draft, fifth, part) !== undefined, added)
  })

  it("an image already there: unchanged, even on a full part", () => {
    const draft: Draft = { kind: "post", text: "Ship it", media: four }
    assert.deepStrictEqual(withMedia(draft, four[0]!, 0), draft)
  })
})

describe("mediaCapacity", () => {
  it.each(
    [
      ["a post holds four", { kind: "post", text: "Ship it" }, 4],
      [
        "a thread holds four a part",
        { kind: "thread", parts: [{ text: "One" }, { text: "Two" }, { text: "Three" }] },
        12
      ],
      ["a reply holds none", { kind: "reply", angle: "Ask how" }, 0]
    ] satisfies ReadonlyArray<readonly [string, Draft, number]>
  )("%s", (_name, draft, expected) => {
    assert.strictEqual(mediaCapacity(draft), expected)
  })
})
