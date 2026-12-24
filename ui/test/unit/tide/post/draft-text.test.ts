import { assert, describe, it } from "@effect/vitest"

import { draftTextParts } from "../../../../src/tide/post/draft-text.ts"

describe("draftTextParts", () => {
  it.each<[string, string, ReturnType<typeof draftTextParts>]>([
    ["plain text is one run, line breaks kept", "One line.\n\nAnother.", [{
      kind: "text",
      text: "One line.\n\nAnother."
    }]],
    ["an empty draft has no runs", "", []],
    ["a mention, a hashtag and a cashtag are their own runs", "Thanks @mira_dev for #effect on $NVDA", [
      { kind: "text", text: "Thanks " },
      { kind: "mention", text: "@mira_dev" },
      { kind: "text", text: " for " },
      { kind: "hashtag", text: "#effect" },
      { kind: "text", text: " on " },
      { kind: "cashtag", text: "$NVDA" }
    ]],
    ["an email address is not a mention", "mail me@example", [{ kind: "text", text: "mail me@example" }]],
    ["a link drops its scheme and its closing full stop", "Read https://www.effect.website/docs.", [
      { kind: "text", text: "Read " },
      { kind: "url", text: "effect.website/docs" },
      { kind: "text", text: "." }
    ]],
    ["a long link is cut at 25 characters", "https://github.com/vmnog/calendarcn/blob/main/README.md", [
      { kind: "url", text: "github.com/vmnog/calendar…" }
    ]],
    ["a bare domain is a link", "see tide.dev now", [
      { kind: "text", text: "see " },
      { kind: "url", text: "tide.dev" },
      { kind: "text", text: " now" }
    ]],
    ["an email address with a domain is neither a mention nor a link", "mail me@example.com", [{
      kind: "text",
      text: "mail me@example.com"
    }]],
    ["a hashtag takes letters outside ASCII", "#café time", [
      { kind: "hashtag", text: "#café" },
      { kind: "text", text: " time" }
    ]],
    ["a link keeps a closing bracket it opened", "see https://en.wikipedia.org/wiki/Foo_(bar).", [
      { kind: "text", text: "see " },
      { kind: "url", text: "en.wikipedia.org/wiki/Foo…" },
      { kind: "text", text: "." }
    ]],
    ["a link inside brackets leaves the closing one out", "(see https://x.com/a)", [
      { kind: "text", text: "(see " },
      { kind: "url", text: "x.com/a" },
      { kind: "text", text: ")" }
    ]],
    ["a number with a dollar sign is not a cashtag", "costs $5", [{ kind: "text", text: "costs $5" }]]
  ])("%s", (_rule, text, runs) => {
    assert.deepStrictEqual(draftTextParts(text), runs)
  })
})
