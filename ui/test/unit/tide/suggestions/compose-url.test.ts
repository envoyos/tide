import { assert, describe, it } from "@effect/vitest"
import { XPostId } from "@envoyos/tide-domain/Ids"

import { composeUrl } from "../../../../src/tide/suggestions/compose-url.ts"

const TARGET = XPostId.make("1866")

describe("composeUrl", () => {
  it.each(
    [
      [
        "a reply opens the post it answers, to be typed there",
        "reply",
        "an angle",
        TARGET,
        "https://x.com/i/status/1866"
      ],
      ["a reply to a mention opens the mention", "mentionReply", "an angle", TARGET, "https://x.com/i/status/1866"],
      [
        "a quote opens the composer with the text and the quoted post",
        "quote",
        "So true",
        TARGET,
        "https://x.com/intent/post?text=So+true&url=https%3A%2F%2Fx.com%2Fi%2Fstatus%2F1866"
      ],
      [
        "a post opens the composer with its text",
        "post",
        "Shipping & learning",
        null,
        "https://x.com/intent/post?text=Shipping+%26+learning"
      ]
    ] as const
  )("%s", (_name, kind, text, target, url) => {
    assert.strictEqual(composeUrl(kind, text, target), url)
  })
})
