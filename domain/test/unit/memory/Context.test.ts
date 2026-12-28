import { assert, describe, it } from "@effect/vitest"
import type { MemoryId } from "@envoyos/tide-domain/Ids"
import { contextOf } from "@envoyos/tide-domain/memory/Context"
import { emptyWorld, fullWorld, ownerFact } from "../../fixtures/Memory.ts"

describe("contextOf", () => {
  it("a full world for one account: the whole document", () => {
    const document = contextOf(fullWorld)

    assert.strictEqual(
      document.text,
      `# Context for @sample123

Today is 2026-12-11.

## You

- I work at Namespace.

## Brief for @sample123

- Focus: Grow to 10k with Effect content
- Voice: Plain, technical, no hype
- Pillars: Effect, TypeScript
- Goal: 4,210 of 10,000 followers by 2027-03-01 (73 a day to go)
- Cadence 2 posts and 5 replies a day, 1 thread a week; today 1 and 3, 1 of 1 threads this week

## About @sample123

- The course opens in March.

## What works and what to avoid

- Question hooks work. (seen 4, evidence 1)

### Every account
- No em dashes. (seen 1, evidence 0)

## Proposed, don't propose again

- [lesson memory_01jf8zq3m27ab8c4d5e6f7g8h4] Threads do better on Sundays.

## Examples

### Your rewrites
- Before: "Effect is great — try it"
  After: "Effect is great, try it"

### Best posts
- "Ship the boring parts first."
  Why: seen by 12,400

## Feedback since the last cycle

- skipped 1, kept 4
- Skipped a reply: "Nice!"; reasons: notMyVoice
- Noted: "Say it like a founder"

## People

### @cap (Cap)
- My founder
- Circle: inner

## Ideas

- A thread on layers.

## Last cycle (2026-12-10)

Wrote 3 replies and a post.`
    )
    assert.strictEqual(document.tokens, 281)
  })

  it("an empty world: only the day, no sections", () => {
    assert.deepStrictEqual(contextOf(emptyWorld), {
      text: "# Context\n\nToday is 2026-12-11.",
      tokens: 8,
      sections: []
    })
  })

  it("a rules section over its budget: cut from the end, with a tide_memory_list line naming what was cut", () => {
    // 400 lessons of about 25 tokens each: 10,000 tokens against a budget of 6,000.
    const lessons = Array.from({ length: 400 }, (_, index) =>
      ownerFact({
        id: `memory_01jf8zq3m27ab8c4d5e6f7g${String(index).padStart(3, "0")}` as MemoryId,
        kind: "lesson",
        accountId: fullWorld.account!.id,
        text: `Lesson ${String(index).padStart(3, "0")}: keep hooks short and concrete, ask one question.`
      }))
    const document = contextOf({ ...emptyWorld, account: fullWorld.account, rules: lessons })

    assert.deepStrictEqual(document.sections, [{ name: "rules", tokens: 5_991, cut: 116 }])
    assert.isTrue(
      document.text.endsWith(
        `- Lesson 283: keep hooks short and concrete, ask one question. (seen 1, evidence 0)\n` +
          `- … 116 more: tide_memory_list { scope: "account", account: "@sample123" }`
      )
    )
  })

  it("a document that must fit shrinks its full sections until it does, and a short one stays whole", () => {
    const facts = Array.from({ length: 100 }, (_, index) =>
      ownerFact({
        id: `memory_01jf8zq3m27ab8c4d5e6f7g${String(index).padStart(3, "0")}` as MemoryId,
        text: `${index} ${"कोर्स मार्च में खुलता है। ".repeat(8)}`
      }))
    const world = { ...fullWorld, you: facts, facts }
    const fits = (text: string) => Buffer.byteLength(text) <= 32_000

    assert.isFalse(fits(contextOf(world).text))
    const short = contextOf(world, fits)
    assert.isTrue(fits(short.text))
    assert.include(short.text, "tide_memory_list")
    assert.strictEqual(contextOf(fullWorld, fits).text, contextOf(fullWorld).text)
  })

  it("the same world with its lists in another order: the same text", () => {
    const reordered = {
      ...fullWorld,
      rules: [...fullWorld.rules].reverse(),
      people: [{ handle: "zed", name: "Zed", lines: [] }, ...fullWorld.people],
      ideas: [
        ownerFact({ id: "memory_01jf8zq3m27ab8c4d5e6f7g8h6" as MemoryId, kind: "idea", text: "Same day, later id." }),
        ...fullWorld.ideas
      ]
    }
    const forwards = { ...reordered, people: [...reordered.people].reverse(), ideas: [...reordered.ideas].reverse() }

    assert.strictEqual(contextOf(reordered).text, contextOf(forwards).text)
  })
})
