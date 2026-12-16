import { assert, describe, layer } from "@effect/vitest"
import * as ChatTest from "effect/chat/ChatTest"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { DriftAlerts } from "../../../../src/modules/alerts/DriftAlerts.ts"
import { responseRecord } from "../../../fixtures/Captures.ts"
import { linkedUser } from "../../../fixtures/Telegram.ts"
import { RecordedModel } from "../../../utils/RecordedModel.ts"
import { ingest } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { drain } from "../../../utils/TestWork.ts"

const KEY = "xChanged:TweetDetail:1970-01-01"
// A day later: its own alert, so its model calls are counted apart from the first test's.
const NEXT_KEY = "xChanged:TweetDetail:1970-01-02"
const MOVED = "The tweet moved under a new result wrapper"

layer(TestFeatures)("DriftTriage", (it) => {
  // Keep the successful capture earlier than the failed batch, which uses its arrival time.
  const alerted = Effect.fnUntraced(function*(key: string) {
    if (key === NEXT_KEY) yield* TestClock.adjust("1 day")
    yield* TestClock.adjust("1 second")
    const linked = yield* linkedUser
    yield* ingest(linked.user.id, [responseRecord("TweetDetail", { capturedAt: 1 })])
    yield* ingest(linked.user.id, [
      responseRecord("TweetDetail", { body: "<html>", capturedAt: 1000 })
    ])
    yield* (yield* RecordedModel).answer({ job: "driftTriage", subject: key, value: { moved: MOVED } })
    yield* (yield* DriftAlerts).xChanged(linked.user.id)
    return linked
  })

  describe("triage", () => {
    it.effect("adds what moved to the drift alert, from the last response that parsed", () =>
      Effect.gen(function*() {
        const { thread, user } = yield* alerted(KEY)

        yield* drain(user.id, "drift.triage")
        const messages = yield* (yield* ChatTest.ChatTest).messages(thread)
        const [prompt] = yield* (yield* RecordedModel).jobPrompts("driftTriage", KEY)

        assert.deepStrictEqual(
          [messages.at(-1)?.text, JSON.stringify(prompt).includes("<x_response operation=\\\"TweetDetail\\\">")],
          [`**What moved in \`TweetDetail\`**\n\n${MOVED}`, true]
        )
      }))

    it.effect("runs once per alert", () =>
      Effect.gen(function*() {
        const { user } = yield* alerted(NEXT_KEY)

        yield* drain(user.id, "drift.triage")
        yield* drain(user.id, "drift.triage")
        const prompts = yield* (yield* RecordedModel).jobPrompts("driftTriage", NEXT_KEY)

        assert.strictEqual(prompts.length, 1)
      }))
  })
})
