/**
 * A single Tide process owns HTTP, its PostgreSQL workflow journal and outbound worker.
 * @stability unstable
 * @since 0.0.1
 */
import { NodeServices } from "@effect/platform-node"
import { database, verify } from "@envoyos/runtime/Database"
import { health, server, web } from "@envoyos/runtime/Server"
import { run } from "@envoyos/runtime/Worker"
import type { Assignment } from "@envoyos/sdk/Jobs"
import { Config, Effect, Layer, Schedule } from "effect"
import {
  ClusterWorkflowEngine,
  RunnerHealth,
  Runners,
  Sharding,
  ShardingConfig,
  SqlMessageStorage,
  SqlRunnerStorage
} from "effect/cluster"
import { layerWebCrypto } from "effect/crypto/Digest"
import { FetchHttpClient, HttpRouter } from "effect/http"

import { application, maintenance } from "./Application.ts"
import { AppConfig } from "./config/AppConfig.ts"
import { history } from "./Migrations.ts"
import { runTool } from "./modules/mcp/Installed.ts"
import { runCommand, telegramJob } from "./modules/telegram/Bot.ts"
import { Messenger } from "./modules/telegram/Messenger.ts"
import { TelegramLinks } from "./modules/telegram/TelegramLinks.ts"
import { Database } from "./platform/db/Database.ts"
import { Background } from "./platform/engine/Measured.ts"
import { Idempotency } from "./platform/http/Idempotency.ts"
import { tideHttp } from "./platform/http/Installed.ts"
import { Models } from "./platform/models/Models.ts"
import { RateLimiterLive } from "./platform/ratelimit/RateLimits.ts"
import { ObjectStorage } from "./platform/storage/ObjectStorage.ts"
import { mediaRoutes } from "./platform/storage/Transfers.ts"
import { tick } from "./roles/Control.ts"
import { FeaturesLive } from "./roles/Features.ts"
import { IngestLive, NotifyLive } from "./roles/Workers.ts"

const dispatch = Effect.fn("Tide.dispatch")(function*(assignment: typeof Assignment.Type) {
  if (assignment.job === maintenance.name) {
    yield* tick(assignment.deadline - maintenance.timeout)
    return true
  }
  if (assignment.job === telegramJob.name) return yield* runCommand(assignment)
  return yield* runTool(assignment)
})

const program = Effect.gen(function*() {
  yield* verify("tide", yield* history)
  const { routes, access, background } = yield* tideHttp(application)
  const issuer = yield* Config.NonEmptyString("ENVOYOS_ISSUER")
  const origin = yield* Config.NonEmptyString("ENVOYOS_ORIGIN")
  // The runtime role cannot create tables. The migrator owns both journals.
  const runner = Sharding.layer.pipe(
    Layer.provideMerge(Runners.layerNoop),
    Layer.provideMerge(SqlMessageStorage.layerStorage({})),
    Layer.provide([SqlRunnerStorage.layerStorage({}), RunnerHealth.layerNoop]),
    Layer.provide(ShardingConfig.layerFromEnv())
  )
  const runtime = ClusterWorkflowEngine.layer.pipe(Layer.provide(runner))
  const services = FeaturesLive.pipe(
    Layer.provideMerge([
      Layer.succeed(Background, background),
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
      AppConfig.layer(origin, issuer.replace("https://api.", "https://mcp.") + "/mcp"),
      runtime
    ])
  )
  const pages = web(application, {
    history: ["/activity", "/asks", "/calendar", "/growth", "/home", "/library", "/people", "/settings", "/suggestions"]
  })
  const http = HttpRouter.serve(Layer.mergeAll(routes, mediaRoutes, health(application), pages), {
    disableLogger: true
  }).pipe(Layer.provide(server))
  const worker = run(application, Object.fromEntries(application.jobs!.map((job) => [job.name, dispatch])))
  // A disabled installation can regain access without a restart. A broken contract must fail visibly.
  const polling = worker.pipe(
    Effect.tapError((error) => Effect.logError("Tide worker stopped", error._tag)),
    Effect.retry({
      schedule: Schedule.spaced("30 seconds"),
      while: (error) => error._tag === "WorkerError" && error.reason === "Denied"
    })
  )
  return yield* Effect.all([Layer.launch(Layer.mergeAll(http, IngestLive, NotifyLive)), polling], {
    concurrency: "unbounded",
    discard: true
  }).pipe(Effect.provide(services))
})

/** @internal */
export const main = program.pipe(
  Effect.provide(database),
  Effect.provide(layerWebCrypto),
  Effect.provide(FetchHttpClient.layer),
  Effect.provide(NodeServices.layer)
)
