import { assert, it } from "@effect/vitest"
import { IssuerUnavailable } from "@envoyos/runtime/Installed"
import { run } from "@envoyos/runtime/Worker"
import { ConfigProvider, Deferred, Effect, Exit, Fiber, Logger, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { randomUUID } from "node:crypto"

import { application } from "../../../src/Application.ts"
import { containDefects } from "../../../src/roles/Dispatch.ts"

const job = "capture.retention"
const installation = randomUUID()
// 1 January 2100: a deadline no run reaches.
const DEADLINE = 4_102_444_800_000

it.effect("reports a dying job as failed and keeps claiming work", () =>
  Effect.gen(function*() {
    const operations: Array<string> = []
    const polledAgain = yield* Deferred.make<void>()
    // The host hands out one assignment, then holds the next claim open.
    const host = HttpClient.make((request) =>
      Effect.gen(function*() {
        const body = JSON.parse(new TextDecoder().decode((request.body as { readonly body: Uint8Array }).body))
        operations.push(body.operation._tag)
        if (body.operation._tag !== "Claim") return HttpClientResponse.fromWeb(request, Response.json({}))
        if (operations.filter((operation) => operation === "Claim").length > 1) {
          yield* Deferred.succeed(polledAgain, undefined)
          return yield* Effect.never
        }
        return HttpClientResponse.fromWeb(
          request,
          Response.json({
            generation: 1,
            assignments: [{
              installation,
              installationRevision: 1,
              restoreGeneration: 1,
              operationKey: "key",
              inputDigest: "digest",
              owner: randomUUID(),
              id: randomUUID(),
              generation: 1,
              job,
              version: 1,
              input: {},
              deadline: DEADLINE,
              traceId: null,
              parentSpanId: null
            }]
          })
        )
      })
    )
    const dying = () => Effect.die(new Error("storage down")).pipe(containDefects(job))
    const worker = yield* run(application, Object.fromEntries(application.jobs!.map(({ name }) => [name, dying])), 1)
      .pipe(
        Effect.provideService(HttpClient.HttpClient, host),
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          ConfigProvider.fromUnknown({
            ENVOYOS_ISSUER: "https://api.example.test",
            ENVOYOS_INSTALLATION: installation,
            ENVOYOS_CREDENTIAL: "x".repeat(40),
            ENVOYOS_ORIGIN: "https://tide.example.test"
          })
        ),
        Effect.forkChild
      )

    // Joining surfaces a worker that stopped instead of waiting for the test to time out.
    yield* Effect.raceFirst(Deferred.await(polledAgain), Fiber.join(worker))
    yield* Fiber.interrupt(worker)

    assert.deepStrictEqual(operations, ["Claim", "Fail", "Claim"])
  }))

it.effect("turns a defect into JobDefect and leaves failures and interruption alone", () =>
  Effect.gen(function*() {
    const died = yield* Effect.flip(Effect.die(new Error("boom")).pipe(containDefects(job)))
    const failed = yield* Effect.flip(Effect.fail("expected").pipe(containDefects(job)))
    const fiber = yield* Effect.forkChild(Effect.never.pipe(containDefects(job)))
    yield* Effect.yieldNow

    assert.isTrue(Schema.is(Schema.Struct({ _tag: Schema.Literal("JobDefect"), job: Schema.Literal(job) }))(died))
    assert.strictEqual(failed, "expected")
    assert.isTrue(Exit.hasInterrupts(yield* Fiber.interrupt(fiber).pipe(Effect.andThen(Fiber.await(fiber)))))
  }))

it.effect("logs an outage apart from a bug", () =>
  Effect.gen(function*() {
    const logs: Array<string> = []
    const recorder = Logger.make(({ logLevel, message }) => {
      logs.push(`${logLevel}: ${Array.isArray(message) ? message[0] : message}`)
    })

    yield* Effect.forEach(
      [new IssuerUnavailable(), new Error("boom")],
      (defect) => Effect.flip(Effect.die(defect).pipe(containDefects(job)))
    ).pipe(Effect.provide(Logger.layer([recorder])))

    assert.deepStrictEqual(logs, ["Warn: Tide job stopped by an outage", "Error: Tide job hit a bug"])
  }))
