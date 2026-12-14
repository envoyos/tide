import { assert, it } from "@effect/vitest"
import { Intelligence, ServiceError, testLayer } from "@envoyos/sdk/Intelligence"
import { Effect, Schema, Stream } from "effect"
import { LanguageModel } from "effect/ai"

import { Models } from "../../../../src/platform/models/Models.ts"

const generation = {
  id: "request",
  profile: "writer",
  revision: 3,
  provider: "local",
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
    assert.strictEqual(response.usage.inputTokens.total, 42)
  }).pipe(Effect.provide(Models.layer), Effect.provide(testLayer({ drafting: generation }))))

it.effect("streams the available role and denies a missing role without keeping the previous session", () =>
  Effect.gen(function*() {
    const models = yield* Models
    const draft = models.draft(LanguageModel.streamText({ prompt: "Draft" }))
    const parts = yield* Stream.runCollect(draft).pipe(Effect.provide(testLayer({ drafting: generation })))

    assert.deepStrictEqual(parts.flatMap((part) => part.type === "text-delta" ? [part.delta] : []), [generation.text])
    assert.strictEqual((yield* Effect.flip(Stream.runDrain(draft)))._tag, "ModelsOff")

    const error = yield* Effect.flip(
      Stream.runDrain(draft).pipe(Effect.provide(testLayer({
        drafting: new ServiceError({ reason: "Denied" })
      })))
    )
    assert.strictEqual(error._tag, "ModelsOff")
  }).pipe(Effect.provide(Models.layer)))
