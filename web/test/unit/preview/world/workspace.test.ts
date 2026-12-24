import { TZDate } from "@date-fns/tz"
import { assert, describe, it } from "@effect/vitest"
import { textOf } from "@envoyos/tide-domain/suggestions/Draft"

import { ACTIONS } from "../../../../src/preview/actions.ts"
import { PreviewStore } from "../../../../src/preview/store.ts"

const ZONE = "Europe/London"
// Late evening, when five hours on lands in the small hours.
const NOW = Date.UTC(2026, 11, 8, 21, 30)

const heavy = () => {
  sessionStorage.clear()
  return new PreviewStore("heavy", ACTIONS, NOW, ZONE).world
}

// Texts written more than once under different keys: post ids, or accounts.
const repeated = (pairs: ReadonlyArray<readonly [string, string]>) => {
  const keys = new Map<string, Set<string>>()
  for (const [text, key] of pairs) keys.set(text, (keys.get(text) ?? new Set()).add(key))
  return [...keys].filter(([, each]) => each.size > 1).map(([text]) => text)
}

describe("Heavy", () => {
  it("gives each account posts and suggestions of its own", () => {
    const world = heavy()
    // A post every account saw is one post; the same words under two ids read as a duplicate in "All accounts".
    // What a post shows, without a reply's leading mention.
    const shown = ({ text, displayRange: [from, to] }: { text: string; displayRange: readonly [number, number] }) =>
      Array.from(text).slice(from, to).join("")
    const posts = [...world.posts.values()].map((record) => [shown(record.card.post), record.card.post.id] as const)
    const suggestions = world.suggestions.map(({ suggestion }) =>
      [textOf(suggestion.draft), suggestion.accountId] as const
    )

    assert.deepStrictEqual(repeated(posts), [])
    assert.deepStrictEqual(repeated(suggestions), [])
  })

  it("suggests posting times in the owner's day, not the small hours", () => {
    const hours = heavy().suggestions.flatMap(({ suggestion }) =>
      suggestion.suggestedAt === null ? [] : [new TZDate(suggestion.suggestedAt.epochMilliseconds, ZONE).getHours()]
    )

    assert.isNotEmpty(hours)
    assert.deepStrictEqual(hours.filter((hour) => hour < 7 || hour > 22), [])
  })
})
