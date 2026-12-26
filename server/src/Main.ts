/**
 * A single Tide process owns HTTP, the transactional outbox and outbound worker.
 * @stability unstable
 * @since 0.0.1
 */
import { NodeServices } from "@effect/platform-node"
import { database, verify } from "@envoyos/runtime/Database"
import { health, server, web } from "@envoyos/runtime/Server"
import { dispatchOutbox, run } from "@envoyos/runtime/Worker"
import { Config, Effect, Layer, Schedule } from "effect"

import { layerWebCrypto } from "effect/crypto/Digest"
import { FetchHttpClient, HttpRouter } from "effect/http"

import { application } from "./Application.ts"
import { AppConfig } from "./config/AppConfig.ts"
import { history } from "./Migrations.ts"
import { expireReviews } from "./modules/review/Reviews.ts"
import { Messenger } from "./modules/telegram/Messenger.ts"
import { TelegramLinks } from "./modules/telegram/TelegramLinks.ts"
import { expireTrials } from "./modules/trial/Workspace.ts"
import { capabilities } from "./platform/Capabilities.ts"
import { Database } from "./platform/db/Database.ts"
import { Idempotency } from "./platform/http/Idempotency.ts"
import { tideHttp } from "./platform/http/Installed.ts"
import { Models } from "./platform/models/Models.ts"
import { RateLimiterLive } from "./platform/ratelimit/RateLimits.ts"
import { ObjectStorage } from "./platform/storage/ObjectStorage.ts"
import { dispatch } from "./roles/Dispatch.ts"
import { FeaturesLive } from "./roles/Features.ts"
import { Intents } from "./roles/Intents.ts"

const program = Effect.gen(function*() {
  const journal = verify(application.id, yield* history)
  yield* journal.pipe(Effect.timeout("5 seconds"))
  const issuer = yield* Config.NonEmptyString("ENVOYOS_ISSUER")
  const origin = yield* Config.NonEmptyString("ENVOYOS_ORIGIN")
  const { routes, access, background } = yield* tideHttp(application, origin)
  const services = FeaturesLive.pipe(
    Layer.provideMerge([
      Intents.layer(),
      access,
      RateLimiterLive,
      Idempotency.layer,
      TelegramLinks.layer,
      Messenger.layer,
      Models.layer,
      ObjectStorage.layer(background)
    ]),
    Layer.provideMerge([
      Database.layer,
      AppConfig.layer(origin, issuer.replace("https://api.", "https://mcp.") + "/mcp")
    ])
  )
  const pages = web(application, {
    history: ["/activity", "/asks", "/calendar", "/growth", "/home", "/library", "/people", "/settings", "/suggestions"]
  })
  const http = HttpRouter.serve(
    Layer.mergeAll(routes, health(application, journal, { capabilities: () => capabilities }), pages),
    {
      disableLogger: true
    }
  ).pipe(Layer.provide(server))
  const worker = run(application, Object.fromEntries(application.jobs!.map((job) => [job.name, dispatch])))
  // A disabled installation can regain access without a restart. A broken contract must fail visibly.
  const polling = worker.pipe(
    Effect.tapError((error) => Effect.logError("Tide worker stopped", error)),
    Effect.retry({
      schedule: Schedule.spaced("30 seconds"),
      while: (error) => error._tag === "WorkerError" && error.reason === "Denied"
    }),
    Effect.catch((error) => Effect.logError("Tide worker requires repair", error))
  )
  const cleanup = Effect.all([
    expireTrials.pipe(Effect.catch((error) => Effect.logError("Trial cleanup failed", error))),
    expireReviews.pipe(Effect.catch((error) => Effect.logError("Review cleanup failed", error)))
  ], { discard: true }).pipe(Effect.repeat(Schedule.spaced("1 hour")))
  return yield* Effect.all([Layer.launch(http), dispatchOutbox(application), polling, cleanup], {
    concurrency: "unbounded",
    discard: true
  }).pipe(Effect.provide(services))
})

/** @internal */
export const main = program.pipe(
  // The server, worker and journal live as long as the process.
  Effect.scoped,
  Effect.provide(database),
  Effect.provide(layerWebCrypto),
  Effect.provide(FetchHttpClient.layer),
  Effect.provide(NodeServices.layer)
)
