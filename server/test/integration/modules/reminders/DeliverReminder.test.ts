import { assert, describe, layer } from "@effect/vitest"
import * as ChatTest from "effect/chat/ChatTest"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { randomUUID } from "node:crypto"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Reminders } from "../../../../src/modules/reminders/Reminders.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { reference } from "../../../../src/roles/Intents.ts"

import { accountInput } from "../../../fixtures/Accounts.ts"
import { linkedUser } from "../../../fixtures/Telegram.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { assignment, drain } from "../../../utils/TestWork.ts"

const ME = { kind: "owner" } as const

layer(TestFeatures)("DeliverReminder", (it) => {
  describe("DeliverReminder", () => {
    it.effect("a post scheduled two seconds ahead: one reminder in the chat, at its time, then sent", () =>
      Effect.gen(function*() {
        const lifecycle = yield* Suggestions
        const chat = yield* ChatTest.ChatTest
        const { user, thread } = yield* linkedUser
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* lifecycle.create(
          user.id,
          ME,
          { account: account.id, kind: "post", draft: { kind: "post", text: "Typed errors" } },
          { dryRun: false }
        )).suggestion
        yield* lifecycle.keep(user.id, ME, made.id)
        const at = DateTime.addDuration(yield* DateTime.now, Duration.seconds(2))
        yield* lifecycle.schedule(user.id, ME, made.id, at)
        const [pending] = yield* (yield* Reminders).ofSuggestion(user.id, made.id)
        const reminder = reference(pending!.id)
        const input = { reminder, wait: 0 }
        const timer = {
          job: "reminder.deliver",
          version: 1,
          key: "reminder." + reminder + ".0",
          input,
          rule: { kind: "once", at: at.epochMilliseconds },
          misfire: "catch_up_once",
          expiresAfterMs: 3600000
        }
        const armed = yield* drain(user.id, "reminder.arm", (op, resource, payload) => {
          assert.deepStrictEqual([op, resource, payload], ["jobs.run", timer.job, { _tag: "Register", timer }])
          return Effect.succeed({
            ...timer,
            id: randomUUID(),
            revision: 1,
            paused: false,
            deleted: false,
            nextAt: timer.rule.at,
            lastSkippedAt: null,
            skipReason: null
          })
        })
        assert.strictEqual(armed, 1)
        assert.strictEqual((yield* chat.messages(thread)).length, 0)
        yield* TestClock.adjust("2 seconds")
        yield* assignment(reference(user.id), timer.job, input, randomUUID())
        yield* assignment(reference(user.id), timer.job, input, randomUUID())
        const messages = yield* chat.messages(thread)
        const [after] = yield* (yield* Reminders).ofSuggestion(user.id, made.id)

        assert.strictEqual(messages.length, 1)
        assert.isTrue(messages[0]!.text.includes("Typed errors"))
        assert.isTrue(DateTime.isGreaterThanOrEqualTo(messages[0]!.timestamp, at))
        assert.strictEqual(after!.status, "sent")
      }))
  })
})
