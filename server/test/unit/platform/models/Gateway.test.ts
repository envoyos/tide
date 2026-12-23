import { assert, it } from "@effect/vitest"
import { Intelligence, ServiceError, testLayer } from "@envoyos/sdk/Intelligence"
import { UserId } from "@envoyos/tide-domain/Ids"
import { Effect, Fiber, Schema, Stream } from "effect"
import { LanguageModel } from "effect/ai"
import { TestClock } from "effect/testing"

import { capabilities } from "../../../../src/platform/Capabilities.ts"
import { Models } from "../../../../src/platform/models/Models.ts"

const generation = {
  id: "request",
  model: "answered-by",
  charge: "settled" as const,
  profile: "writer",
  revision: 3,
  provider: "ollama" as const,
  text: "Here is a draft.",
  tools: [],
  reserved: 130,
  cost: 42,
  usage: { input: 42, output: 8, cached: 10, reasoning: 0 }
}

it.effect("pins an assigned role, keeps the system instruction separate and forwards a screenshot", () =>
  Effect.gen(function*() {
    const service = yield* Intelligence
    const models = yield* Models
    const request = LanguageModel.generateObject({
      schema: Schema.Struct({ title: Schema.String }),
      prompt: [
        { role: "system", content: "Read the screenshot." },
        {
          role: "user",
          content: [
            { type: "file", mediaType: "image/png", data: new Uint8Array([1, 2]) },
            { type: "text", text: "Read me" }
          ]
        }
      ]
    })

    const response = yield* models.draftOnce(request).pipe(
      Effect.provideService(Intelligence, {
        ...service,
        generate: (prompt, schema) => {
          assert.deepStrictEqual(prompt.assignment, { profile: "writer", revision: 3 })
          assert.deepStrictEqual(prompt.image, { mime: "image/png", base64: "AQI=" })
          assert.strictEqual(prompt.system, "Read the screenshot.")
          assert.strictEqual(prompt.input, "Read me")
          assert.isDefined(schema)

          return Effect.succeed({ ...generation, object: { title: "Draft" } })
        }
      })
    )

    assert.strictEqual(response.value.title, "Draft")
    assert.strictEqual(response.content.find((part) => part.type === "finish")?.metadata.costMicros, 42)
    assert.strictEqual(response.content.find((part) => part.type === "finish")?.metadata.model, "answered-by")
    assert.strictEqual(response.usage.inputTokens.total, 42)
  }).pipe(Effect.provide(Models.layer), Effect.provide(testLayer({ drafting: generation }))))

it.effect("streams the available role and denies a missing role without keeping the previous session", () =>
  Effect.gen(function*() {
    const models = yield* Models
    const draft = models.draft(LanguageModel.streamText({ prompt: "Draft" }))
    const parts = yield* Stream.runCollect(draft).pipe(Effect.provide(testLayer({ drafting: generation })))

    assert.deepStrictEqual(parts.flatMap((part) => part.type === "text-delta" ? [part.delta] : []), [generation.text])
    assert.strictEqual((yield* Effect.flip(Stream.runDrain(draft)))._tag, "ModelsOff")

    yield* Effect.flip(Stream.runDrain(draft).pipe(Effect.provide(testLayer({}))))
    assert.strictEqual(capabilities.ai, "disabled")
    const error = yield* Effect.flip(
      Stream.runDrain(draft).pipe(Effect.provide(testLayer({
        drafting: new ServiceError({ reason: "Denied" })
      })))
    )
    assert.strictEqual(error._tag, "ModelsOff")
  }).pipe(Effect.provide(Models.layer)))

it.effect("retries a rate-limited call with the same key and answers", () =>
  Effect.gen(function*() {
    const service = yield* Intelligence
    const models = yield* Models
    const keys: Array<string> = []
    const request = LanguageModel.generateObject({ schema: Schema.Struct({ title: Schema.String }), prompt: "Name it" })

    const fiber = yield* Effect.forkChild(
      models.draftOnce(request).pipe(
        Effect.provideService(Intelligence, {
          ...service,
          generate: (prompt) => {
            keys.push(prompt.key)
            return keys.length === 1
              ? Effect.fail(new ServiceError({ reason: "Limited", charge: "uncharged" }))
              : Effect.succeed({ ...generation, object: { title: "Draft" } })
          }
        })
      )
    )
    yield* TestClock.adjust("10 seconds")
    const response = yield* Fiber.join(fiber)

    assert.strictEqual(response.value.title, "Draft")
    assert.strictEqual(keys.length, 2)
    assert.strictEqual(keys[0], keys[1])
  }).pipe(Effect.provide(Models.layer), Effect.provide(testLayer({ drafting: generation }))))

it.effect("does not retry even a limited call when its charge is unresolved", () =>
  Effect.gen(function*() {
    const service = yield* Intelligence
    const models = yield* Models
    let calls = 0
    const request = LanguageModel.generateObject({ schema: Schema.Struct({ title: Schema.String }), prompt: "Name it" })

    const fiber = yield* Effect.forkChild(Effect.flip(
      models.draftOnce(request).pipe(
        Effect.provideService(Intelligence, {
          ...service,
          generate: () => {
            calls++
            return Effect.fail(new ServiceError({ reason: "Limited", charge: "unresolved" }))
          }
        })
      )
    ))
    yield* TestClock.adjust("10 seconds")
    const error = yield* Fiber.join(fiber)

    assert.deepStrictEqual([error._tag, calls], ["AiError", 1])
  }).pipe(Effect.provide(Models.layer), Effect.provide(testLayer({ drafting: generation }))))

it.effect("reads the assigned models, the budget windows and the settled history from the host's usage", () =>
  Effect.gen(function*() {
    const service = yield* Intelligence
    const models = yield* Models
    const window = (spentMicros: number, paused: boolean) => ({ spentMicros, capMicros: 1_000_000, paused })
    const host = {
      ...service,
      usage: (role: string) =>
        Effect.succeed({
          model: role === "drafting" ? "writer" : "reader",
          assignment: { profile: role === "drafting" ? "writer" : "reader", revision: 1 },
          day: window(role === "drafting" ? 1_000_000 : 0, role === "drafting"),
          month: window(2_000_000, false),
          history: [{ day: role === "drafting" ? "1970-01-02" : "1970-01-01", model: "m", calls: 1, costMicros: 5 }]
        })
    }

    const active = yield* models.current!(UserId.make("user_01m9d3xr80f8dr5gymwqvafe69")).pipe(
      Effect.provideService(Intelligence, host)
    )
    const history = yield* models.history!(UserId.make("user_01m9d3xr80f8dr5gymwqvafe69"), 2).pipe(
      Effect.provideService(Intelligence, host)
    )

    assert.deepStrictEqual(
      [
        active.draftModel,
        active.smallModel,
        active.drafting,
        active.paused,
        active.windows?.day,
        active.windows?.month
      ],
      ["writer", "reader", true, true, window(1_000_000, true), window(2_000_000, false)]
    )
    assert.deepStrictEqual(history.map((row) => [row.day, row.role]), [
      ["1970-01-02", "drafting"],
      ["1970-01-01", "classification"]
    ])
  }).pipe(Effect.provide(Models.layer), Effect.provide(testLayer({}))))
