import { assert, describe, it } from "@effect/vitest"
import { isPrivatePage, isPrivateUrl, pageKindOf } from "@envoyos/tide-x/Pages"

describe("isPrivatePage", () => {
  it.each(
    [
      ["/messages", true],
      ["/messages?tab=all", true],
      ["/%6Dessages/123-456", true],
      ["/messages%2F123-456", true],
      ["/messages/123-456", true],
      ["/i/chat/1", true],
      ["/settings/account", true],
      ["/i/flow/login", true],
      ["/i/premium_sign_up", true],
      ["/i/premium", true],
      ["/i/money/send", true],
      ["/i/grok", true],
      ["/Messages/123-456", true],
      ["/SETTINGS", true],
      ["/home", false],
      ["/accountant", false],
      ["/sample123", false]
    ] as const
  )("%s: %s", (path, expected) => {
    assert.strictEqual(isPrivatePage(path), expected)
  })
})

describe("isPrivateUrl", () => {
  it.each(
    [
      ["https://x.com/messages/123-456", true],
      ["https://mobile.twitter.com/settings", true],
      ["https://x.com./messages", true],
      ["/messages/compose?recipient_id=1", true],
      ["https://x.com/sample123/status/1", false],
      ["https://example.com/settings", false],
      ["https://x.com:bad/", true]
    ] as const
  )("%s: %s", (url, expected) => {
    assert.strictEqual(isPrivateUrl(url), expected)
  })
})

describe("pageKindOf", () => {
  it.each(
    [
      ["/", "home"],
      ["/home", "home"],
      ["/explore/tabs/news", "explore"],
      ["/search", "search"],
      ["/notifications/mentions", "notifications"],
      ["/sample123/status/1", "post"],
      ["/i/bookmarks", "bookmarks"],
      ["/i/history/likes", "likes"],
      ["/i/account_analytics/content", "analytics"],
      ["/i/jf/creators/studio", "creatorStudio"],
      ["/compose/articles", "articles"],
      ["/sample123", "profile"],
      ["/sample123/with_replies", "profile"],
      ["/messages/1-2", null],
      ["/Messages", null],
      ["/settings/account", null],
      ["/i/keyboard_shortcuts", null],
      ["/tos", null]
    ] as const
  )("%s: %s", (path, expected) => {
    assert.strictEqual(pageKindOf(path), expected)
  })
})
