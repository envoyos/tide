import { assert, describe, it } from "@effect/vitest"
import { database } from "@envoyos/runtime/Database"
import { TideApi } from "@envoyos/tide-domain/Api"
import { PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import { isRetryable, RateLimited } from "@envoyos/tide-domain/Errors"
import { ConfigProvider, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter, HttpServerResponse } from "effect/http"
import * as HttpApiClient from "effect/http-api/HttpApiClient"

import { AuditLog } from "../../../../src/modules/audit/AuditLog.ts"
import { LiveCredentialsLive } from "../../../../src/modules/auth/Authentication.ts"
import { Devices } from "../../../../src/modules/devices/Devices.ts"
import { LiveEvents } from "../../../../src/modules/events/LiveEvents.ts"
import { Users } from "../../../../src/modules/users/Users.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { Callers, LiveCredentials } from "../../../../src/platform/http/Caller.ts"
import { Idempotency } from "../../../../src/platform/http/Idempotency.ts"
import { classOf, LIMITS, RateLimiterLive } from "../../../../src/platform/ratelimit/RateLimits.ts"
import { withRequestLimits } from "../../../../src/roles/Api.ts"

describe("classOf", () => {
  it.each(
    [
      ["health", "GET", "/health/ready", undefined],
      ["another app", "POST", "/drive/devices/pair", undefined],
      ["reading the session", "GET", "/tide/auth/session", "read"],
      ["issuing a pairing code", "POST", "/tide/devices/pairings", "write"],
      ["a pairing attempt", "POST", "/tide/devices/pair", "pair"],
      ["a capture upload", "POST", "/tide/ingest", "ingest"],
      ["a read", "GET", "/tide/version", "read"],
      ["a HEAD", "HEAD", "/tide/version", "read"],
      ["a write", "PATCH", "/tide/accounts/account_01m9d3xr80f8dr5gymwqvafe69", "write"]
    ] as const
  )("%s", (_, method, path, expected) => {
    assert.strictEqual(classOf(method, path), expected)
  })
})

it.effect("a typed client decodes a refused pairing as a retryable RateLimited", () =>
  Effect.gen(function*() {
    const routes = withRequestLimits(
      HttpRouter.add("POST", "/tide/devices/pair", Effect.succeed(HttpServerResponse.empty({ status: 404 })))
    ).pipe(
      Layer.provide([Layer.mock(Idempotency)({}), RateLimiterLive]),
      Layer.provide(Callers.layer),
      Layer.provide(Layer.mock(LiveCredentials)({}))
    )
    const { dispose, handler } = HttpRouter.toWebHandler(routes, { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(dispose))

    const client = yield* HttpApiClient.make(TideApi, { baseUrl: "https://tide.example.org" }).pipe(
      Effect.provideService(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.promise(async () =>
            HttpClientResponse.fromWeb(
              request,
              await handler(new Request(request.url, { method: request.method, body: "{}" }))
            )
          )
        )
      )
    )
    const pair = client.pairing.pair({ payload: { code: PairingCode.make("ABCDEFGH") } }).pipe(Effect.flip)

    for (let attempt = 0; attempt < LIMITS.pair.limit; attempt++) yield* pair
    const refused = yield* pair

    assert.instanceOf(refused, RateLimited)
    assert.isTrue(isRetryable(refused))
  }))

it.effect("a device token the database can't check is limited by its address and passed on", () =>
  Effect.gen(function*() {
    // Nothing listens on port 1, so every query fails to connect.
    const unreachable = Database.layer.pipe(
      Layer.provideMerge(database),
      Layer.provide(
        ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: "postgresql://tide@127.0.0.1:1/tide" }))
      )
    )
    const routes = withRequestLimits(
      HttpRouter.add("POST", "/tide/accounts", Effect.succeed(HttpServerResponse.empty({ status: 204 })))
    ).pipe(
      Layer.provide([Layer.mock(Idempotency)({}), RateLimiterLive]),
      Layer.provide(Callers.layer),
      Layer.provide(LiveCredentialsLive),
      Layer.provide([Devices.layer, Layer.mock(Users)({})]),
      Layer.provide([unreachable, Layer.mock(AuditLog)({}), Layer.mock(LiveEvents)({})])
    )
    const { dispose, handler } = HttpRouter.toWebHandler(routes, { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(dispose))

    const response = yield* Effect.promise(() =>
      handler(
        new Request("https://tide.example.org/tide/accounts", {
          method: "POST",
          headers: { authorization: "Bearer tide_unchecked" }
        })
      )
    )

    assert.strictEqual(response.status, 204)
  }))
