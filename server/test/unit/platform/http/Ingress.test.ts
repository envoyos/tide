import { assert, it } from "@effect/vitest"
import { installed, InstalledSession } from "@envoyos/runtime/Installed"
import { Application } from "@envoyos/sdk/Application"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/Contract"
import { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { ConfigProvider, Effect, Layer, Option } from "effect"
import { FetchHttpClient, HttpRouter, HttpServerResponse } from "effect/http"
import { randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { Devices } from "../../../../src/modules/devices/Devices.ts"
import { BodyLimitMiddleware } from "../../../../src/platform/http/BodyLimit.ts"
import { LiveCredentials } from "../../../../src/platform/http/Caller.ts"
import { ingress } from "../../../../src/platform/http/Ingress.ts"

it.effect("checks extension origin, protocol and credentials before dispatching a paired request", () =>
  Effect.gen(function*() {
    const origin = "https://tide.example.org"
    const extension = "chrome-extension://" + "a".repeat(32)
    const owner = randomUUID()
    const auth = yield* installed(Application.make({
      id: "tide",
      name: "Tide",
      description: "Tide",
      version: "0.0.1",
      surfaces: ["web"],
      capabilities: { required: [], optional: [] }
    })).pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
        ENVOYOS_ISSUER: "https://api.example.org",
        ENVOYOS_ORIGIN: origin,
        ENVOYOS_CREDENTIAL: "a".repeat(32),
        ENVOYOS_INSTALLATION: randomUUID()
      })))
    )
    const { preflight, middleware } = ingress(origin, extension, auth)
    const routes = Layer.merge(
      HttpRouter.add("POST", "/tide/devices/pair", Effect.succeed(HttpServerResponse.empty({ status: 201 }))),
      HttpRouter.add(
        "GET",
        "/tide/devices/me",
        Effect.gen(function*() {
          const session = yield* Effect.serviceOption(InstalledSession)
          return HttpServerResponse.text(Option.isSome(session) ? session.value.actor.id : "missing")
        })
      )
    ).pipe(
      Layer.provide(BodyLimitMiddleware),
      Layer.provide(middleware),
      Layer.provide(Layer.mock(Devices, {})),
      Layer.provide(Layer.succeed(LiveCredentials, {
        resolve: () => Effect.succeed({
          id: UserId.make(fromUUID(owner, "user")),
          scopes: ["read"],
          via: { _tag: "Device", device: DeviceId.make(fromUUID(randomUUID(), "device")) }
        })
      }))
    )

    const { handler, dispose } = HttpRouter.toWebHandler(Layer.merge(routes, preflight), { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(dispose))
    const request = (method: string, path: string, headers: Record<string, string>) =>
      Effect.promise(() =>
        handler(new Request(origin + path, { method, headers: { host: new URL(origin).host, ...headers } }))
      )

    const pair = "/tide/devices/pair"
    const preflightHeaders = { origin: extension, "access-control-request-method": "POST" }
    assert.strictEqual((yield* request("OPTIONS", pair, preflightHeaders)).status, 204)
    assert.strictEqual((yield* request("OPTIONS", "/tide/me", preflightHeaders)).status, 403)
    const headers = { origin: extension, [contractVersionHeader]: String(ContractVersion) }
    assert.strictEqual((yield* request("POST", pair, { ...headers, origin: "https://other.example.org" })).status, 403)
    assert.strictEqual((yield* request("POST", pair, { origin: extension })).status, 426)
    assert.strictEqual((yield* request("POST", pair, { ...headers, "content-length": "999999" })).status, 413)
    assert.strictEqual((yield* request("POST", pair, headers)).status, 201)

    const path = "/tide/devices/me"
    const device = { ...headers, authorization: "Bearer tide_extension_test" }
    assert.strictEqual((yield* request("GET", path, { ...device, cookie: "__Host-installed=other" })).status, 403)
    assert.strictEqual((yield* request("GET", path, {})).status, 401)
    const response = yield* request("GET", path, device)
    assert.strictEqual(response.headers.get("access-control-allow-origin"), extension)
    assert.strictEqual(yield* Effect.promise(() => response.text()), owner)
  }))
