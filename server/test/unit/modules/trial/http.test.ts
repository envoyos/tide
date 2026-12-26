import { assert, it } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { maxBodySize } from "@envoyos/runtime/Server"
import { PrincipalId } from "@envoyos/sdk/Identifiers"
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core"
import { Cause, Effect, Layer, Logger } from "effect"
import { HttpIncomingMessage, HttpRouter, HttpServer } from "effect/http"
import * as SqlError from "effect/sql/SqlError"
import { randomUUID } from "node:crypto"

import { trialRoutes } from "../../../../src/modules/trial/http.ts"
import { Database } from "../../../../src/platform/db/Database.ts"

const grant = randomUUID()
const guest = {
  installation: randomUUID(),
  actor: { id: PrincipalId.make(randomUUID()), kind: "guest", fresh: false },
  grant: {
    id: grant,
    workspace: "test-" + grant,
    tester: true,
    actions: ["trial.read"],
    expires: Date.UTC(2100, 0, 1),
    revision: 1
  }
} as unknown as InstalledSession["Service"]

const serve = Effect.fnUntraced(
  function*(transaction: () => Effect.Effect<never, unknown>, logger: Logger.Logger<unknown, void>) {
    const signedIn =
      HttpRouter.middleware<{ provides: InstalledSession }>()((route) =>
        Effect.provideService(route, InstalledSession, guest)
      ).layer
    const { dispose, handler } = HttpRouter.toWebHandler(
      trialRoutes({ protectWith: () => signedIn } as unknown as Parameters<typeof trialRoutes>[0]).pipe(
        Layer.provideMerge([
          Layer.succeed(Database, { transaction } as unknown as Database["Service"]),
          Logger.layer([logger]),
          HttpServer.layerServices,
          // The runtime's server sets its own, larger limit, which the route's must win over.
          Layer.succeed(HttpIncomingMessage.MaxBodySize, maxBodySize)
        ])
      ),
      { disableLogger: true }
    )
    yield* Effect.addFinalizer(() => Effect.promise(dispose))
    return (init?: RequestInit) =>
      Effect.promise(async () => {
        const response = await handler(new Request("https://tide.example.org/trial/workspace", init))
        return { status: response.status, body: await response.json() as unknown }
      })
  }
)

it.effect("a trial read that fails is logged with its cause and answered as an outage", () =>
  Effect.gen(function*() {
    const failure = new EffectDrizzleQueryError({
      query: "select 1",
      params: [],
      cause: Cause.fail(new SqlError.SqlError({ reason: new SqlError.ConnectionError({ cause: new Error("gone") }) }))
    })
    const logged: Array<unknown> = []
    const recorder = Logger.make(({ message }) => {
      logged.push(...(Array.isArray(message) ? message : [message]))
    })
    const request = yield* serve(() => Effect.fail(failure), recorder)

    assert.deepStrictEqual(yield* request(), {
      status: 503,
      body: { _tag: "Unavailable", dependency: "database", retryAfterSeconds: null }
    })
    assert.include(logged, failure)
  }))

it.effect("a trial write over the limit is refused as too large, though it didn't say how long it is", () =>
  Effect.gen(function*() {
    const request = yield* serve(() => Effect.die("never reached"), Logger.make(() => {}))

    const refused = yield* request({
      method: "POST",
      headers: { "content-type": "application/json" },
      // Streamed, so the request has no `content-length`.
      body: new Blob([new Uint8Array(32 * 1024 + 1)]).stream(),
      duplex: "half"
    } as RequestInit)

    assert.deepStrictEqual(refused, { status: 413, body: { _tag: "PayloadTooLarge" } })
  }))
