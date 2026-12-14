import { assert, describe, layer } from "@effect/vitest"
import type { SuggestionInput } from "@envoyos/tide-domain/suggestions/Suggestion"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Progress } from "../../../../src/modules/results/Progress.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Posting } from "../../../../src/modules/suggestions/Posting.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const OWNER = { kind: "owner" } as const
const SAVE = { dryRun: false }

const DAY = 86_400_000

// Days after the epoch, Thursday 1 January 1970, UTC. The tests share one clock, so each sets its own time.
const day = (n: number) => TestClock.setTime(n * DAY)

layer(TestFeatures)("Progress", (it) => {
  // The owner says a suggestion was posted before any capture shows it.
  const saidPosted = Effect.fnUntraced(function*(input: Omit<SuggestionInput, "account">) {
    const { user } = yield* ownerFixture
    yield* (yield* UserSettings).update(user.id, { timeZone: "UTC" })
    const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
    const { suggestion } = yield* (yield* Suggestions).create(
      user.id,
      OWNER,
      { ...input, account: account.id } as SuggestionInput,
      SAVE
    )
    yield* (yield* Posting).post(user.id, OWNER, suggestion.id, {
      postId: null,
      postedAt: null,
      match: { by: "owner", similarity: null, confidence: "sure" }
    })
    return { user, account, suggestion }
  })

  describe("done", () => {
    it.effect("a thread posted on Monday, read on Sunday: this week's, as the plan's weeks start on Monday", () =>
      Effect.gen(function*() {
        yield* day(4)
        const { account, user } = yield* saidPosted({
          kind: "thread",
          draft: { kind: "thread", parts: [{ text: "One" }, { text: "Two" }] }
        })

        yield* day(10)
        const done = yield* (yield* Progress).done(user.id, account)

        assert.strictEqual(done.threadsThisWeek, 1)
      }))

    it.effect("an article posted on the last of the month, noted on the first: last month's, not this month's", () =>
      Effect.gen(function*() {
        yield* day(30)
        const { account, suggestion, user } = yield* saidPosted({
          kind: "article",
          draft: { kind: "article", title: "Typed errors", parts: [{ text: "Why they help" }] }
        })
        const progress = yield* Progress
        const before = yield* progress.done(user.id, account)

        yield* day(31)
        yield* (yield* Suggestions).note(user.id, OWNER, suggestion.id, "Did well")
        const after = yield* progress.done(user.id, account)

        assert.deepStrictEqual([before.longThisMonth, after.longThisMonth], [1, 0])
      }))
  })
})
