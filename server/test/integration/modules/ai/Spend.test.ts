import { assert, layer } from "@effect/vitest"
import { Intelligence, testLayer } from "@envoyos/sdk/Intelligence"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"
import * as TestClock from "effect/testing/TestClock"
import { ModelJobs } from "../../../../src/modules/ai/ModelJobs.ts"
import { Spend } from "../../../../src/modules/ai/Spend.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Models } from "../../../../src/platform/models/Models.ts"
import { useBudget } from "../../../fixtures/Budgets.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { testFeatures } from "../../../utils/TestFeatures.ts"

const configured = Layer.effect(
  Models,
  Effect.gen(function*() {
    const defaults = yield* Models
    return Models.of({
      ...defaults,
      current: () => Effect.succeed({ ...defaults, on: true, drafting: true, draftModel: "writer" })
    })
  })
).pipe(Layer.provide(Models.layerOff))

layer(testFeatures(configured))("Model configuration", (it) => {
  it.effect("reports current profiles even when the startup models were disabled", () => Effect.gen(function*() {
    const { user } = yield* ownerFixture
    const status = yield* (yield* Spend).status(user.id)
    assert.deepStrictEqual([status.drafting, status.classification, status.draftModel], [true, false, "writer"])
    const spend = yield* Spend
    assert.deepStrictEqual(yield* spend.check(user.id, "ask"), { _tag: "Ok" })
    assert.deepStrictEqual(yield* spend.check(user.id, "screenshotRead"), { _tag: "Ok" })
    assert.deepStrictEqual(yield* spend.check(user.id, "askTitle"), { _tag: "Off" })
    yield* (yield* UserSettings).update(user.id, { models: { on: false, off: [] } })
    assert.deepStrictEqual(yield* spend.check(user.id, "ask"), { _tag: "Off" })
  }))

  // The windows come from the host's usage report (read in Gateway.test.ts); this guards how Spend reads them.
  it.effect("stops jobs while the day's window is over its cap, and runs them once it is under", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const other = yield* ownerFixture
      const spend = yield* Spend
      yield* useBudget(user.id)
      assert.deepStrictEqual(yield* spend.check(user.id, "ask"), { _tag: "Stopped", until: "tomorrow" })
      assert.deepStrictEqual((yield* spend.status(other.user.id)).day.spentMicros, 0)
      assert.deepStrictEqual((yield* spend.status(other.user.id)).day.capMicros, null)
      yield* TestClock.adjust("1 day")
      const current = yield* spend.status(user.id)
      assert.deepStrictEqual([current.day.spentMicros, current.month.spentMicros], [0, 3_000_000])
      assert.deepStrictEqual(yield* spend.check(user.id, "ask"), { _tag: "Ok" })
    }))
})

const titled = {
  id: "request",
  model: "reader",
  charge: "settled" as const,
  profile: "reader",
  revision: 1,
  provider: "ollama" as const,
  text: "",
  object: { title: "Morning" },
  tools: [],
  reserved: 10,
  cost: 5
}

layer(testFeatures(Models.layer))("Model calls", (it) => {
  it.effect("a job reads the assignment and budget once, then sends only its calls to the host", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const jobs = yield* ModelJobs
      const service = yield* Intelligence
      const requests: Array<string> = []
      const host = Intelligence.of({
        ...service,
        usage: (role, days) => Effect.andThen(Effect.sync(() => requests.push("usage")), service.usage(role, days)),
        generate: (prompt, schema) =>
          Effect.andThen(Effect.sync(() => requests.push("generate")), service.generate(prompt, schema))
      })
      const name = jobs.generate(user.id, "askTitle", {
        schema: Schema.Struct({ title: Schema.String }),
        prompt: "Name"
      })

      const outcomes = yield* Models.pin(yield* Models, user.id, Effect.all([name, name, name])).pipe(
        Effect.provideService(Intelligence, host)
      )

      assert.deepStrictEqual(outcomes.map((outcome) => outcome._tag), ["Answered", "Answered", "Answered"])
      assert.deepStrictEqual(requests, ["usage", "usage", "generate", "generate", "generate"])
    }).pipe(Effect.provide(testLayer({ classification: titled }))))
})
