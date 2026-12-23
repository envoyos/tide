import { assert, describe, layer } from "@effect/vitest"
import { DeviceId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { SuggestionSummaries } from "../../../../src/modules/suggestions/SuggestionSummaries.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const ME = { kind: "owner" } as const
const CYCLE = { kind: "cycle", deviceId: DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69") } as const
const SAVE = { dryRun: false }

layer(TestFeatures)("SuggestionSummaries", (it) => {
  describe("summary", () => {
    it.effect("past a page of open suggestions: every one counted, the oldest urgent next, the soonest scheduled", () =>
      Effect.gen(function*() {
        const lifecycle = yield* Suggestions
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const post = (text: string, priority: "now" | "week" = "week") =>
          lifecycle.create(user.id, CYCLE, {
            account: account.id,
            kind: "post",
            priority,
            draft: { kind: "post", text }
          }, SAVE)
        const now = yield* DateTime.now
        // The oldest open suggestions: five scheduled (the latest first), then the one to review first.
        for (const day of [5, 4, 3, 2, 1]) {
          const { suggestion } = yield* post(`Scheduled ${day}`)
          yield* lifecycle.schedule(user.id, ME, suggestion.id, DateTime.addDuration(now, Duration.days(day)))
        }
        yield* post("Urgent", "now")
        // A full page of newer ones, and more.
        yield* Effect.forEach(Array.from({ length: 110 }, (_, n) => `Later ${n}`), (text) => post(text), {
          discard: true
        })

        const summary = yield* (yield* SuggestionSummaries).summary(user.id, account.id)

        assert.deepStrictEqual(
          [summary.review, summary.next?.draft, summary.upcoming.map((item) => item.draft)],
          [
            111,
            { kind: "post", text: "Urgent" },
            [1, 2, 3, 4].map((day) => ({ kind: "post", text: `Scheduled ${day}` }))
          ]
        )
      }))
  })
})
