import { assert, it } from "@effect/vitest"
import { installed, InstalledSession, IssuerUnavailable } from "@envoyos/runtime/Installed"
import { extensionId } from "@envoyos/tide-domain/Contract"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { ConfigProvider, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient, HttpRouter, HttpServerResponse } from "effect/http"
import { createHash, randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { manifest } from "../../../../../extension/manifest.ts"
import { application } from "../../../../src/Application.ts"
import { Devices } from "../../../../src/modules/devices/Devices.ts"
import { BodyLimitMiddleware } from "../../../../src/platform/http/BodyLimit.ts"
import { LiveCredentials } from "../../../../src/platform/http/Caller.ts"
import { ingress } from "../../../../src/platform/http/Ingress.ts"

it.effect("lets extensions of any browser in but no website, and checks protocol and credentials before dispatching a paired request", () =>
  Effect.gen(function*() {
    const origin = "https://tide.example.org"
    const key = manifest({ version: application.version, build: 1, background: "background.js" }).key
    const digest = createHash("sha256").update(Buffer.from(key, "base64")).digest("hex").slice(0, 32)
    const id = digest.replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)))

    // Tide opens the extension's page by its id, so the constant has to follow the manifest's key.
    assert.strictEqual(extensionId, id)
    const extension = "chrome-extension://" + id
    const owner = randomUUID()
    const auth = yield* installed(application).pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
        ENVOYOS_ISSUER: "https://api.example.org",
        ENVOYOS_ORIGIN: origin,
        ENVOYOS_CREDENTIAL: "a".repeat(32),
        ENVOYOS_INSTALLATION: randomUUID()
      })))
    )
    const serve = (dependencies: Pick<typeof auth, "owner" | "background">) => {
      const { preflight, middleware } = ingress(origin, dependencies)
      const routes = Layer.mergeAll(
        HttpRouter.add("POST", "/tide/devices/pair", Effect.succeed(HttpServerResponse.empty({ status: 201 }))),
        HttpRouter.add("POST", "/tide/ingest", Effect.succeed(HttpServerResponse.empty({ status: 201 }))),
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
      return Effect.gen(function*() {
        const { handler, dispose } = HttpRouter.toWebHandler(Layer.merge(routes, preflight), { disableLogger: true })
        yield* Effect.addFinalizer(() => Effect.promise(dispose))
        return (method: string, path: string, headers: Record<string, string>) =>
          Effect.promise(() =>
            handler(new Request(origin + path, { method, headers: { host: new URL(origin).host, ...headers } }))
          )
      })
    }
    const request = yield* serve(auth)

    const pair = "/tide/devices/pair"
    const preflightHeaders = { origin: extension, "access-control-request-method": "POST" }
    assert.strictEqual((yield* request("OPTIONS", pair, preflightHeaders)).status, 204)
    assert.strictEqual((yield* request("OPTIONS", "/tide/me", preflightHeaders)).status, 403)
    // Every call the extension makes (`client.*` in its background). One missing here fails its feature on every post.
    for (
      const call of [
        "GET /tide/devices/me",
        "POST /tide/ingest",
        "GET /tide/overlay",
        "GET /tide/library/posts/1870000000000000000",
        "GET /tide/ask/conversations",
        "POST /tide/ask/conversations",
        "GET /tide/ask/conversations/conversation_1",
        "POST /tide/ask/conversations/conversation_1/angles/angle_1/keep",
        "POST /tide/ask/run",
        "POST /tide/ask/check"
      ]
    ) {
      const [method, path] = call.split(" ")
      const asked = { origin: extension, "access-control-request-method": method }
      assert.strictEqual((yield* request("OPTIONS", path, asked)).status, 204, call)
    }
    const search = { origin: extension, "access-control-request-method": "GET" }
    assert.strictEqual((yield* request("OPTIONS", "/tide/library/posts", search)).status, 403)
    const headers = { origin: extension, [contractVersionHeader]: String(ContractVersion) }
    const site = "https://other.example.org"
    assert.strictEqual((yield* request("POST", pair, { ...headers, origin: site })).status, 403)
    assert.strictEqual((yield* request("OPTIONS", pair, { ...preflightHeaders, origin: site })).status, 403)
    // WebKit makes up the extension's origin, or sends "null".
    for (const made of ["webkit-extension://" + randomUUID(), "null"]) {
      assert.strictEqual((yield* request("OPTIONS", pair, { ...preflightHeaders, origin: made })).status, 204)
      const paired = yield* request("POST", pair, { ...headers, origin: made })
      assert.strictEqual(paired.status, 201)
      assert.strictEqual(paired.headers.get("access-control-allow-origin"), made)
    }
    assert.strictEqual(
      (yield* request("POST", pair, { [contractVersionHeader]: String(ContractVersion) })).status,
      201
    )
    assert.strictEqual((yield* request("POST", pair, { origin: extension })).status, 426)
    assert.strictEqual((yield* request("POST", pair, { ...headers, "content-length": "999999" })).status, 413)
    assert.strictEqual((yield* request("POST", pair, headers)).status, 201)

    const path = "/tide/devices/me"
    const device = { ...headers, authorization: "Bearer tide_extension_test" }
    assert.strictEqual((yield* request("GET", path, { ...device, cookie: "__Host-installed=other" })).status, 403)
    assert.strictEqual((yield* request("GET", path, { ...device, origin: site })).status, 403)
    assert.strictEqual((yield* request("GET", path, {})).status, 401)
    const response = yield* request("GET", path, device)
    assert.strictEqual(response.headers.get("access-control-allow-origin"), extension)
    assert.strictEqual(yield* Effect.promise(() => response.text()), owner)

    // An issuer outage answers the declared, retryable `Unavailable`, which a client decodes.
    const down = yield* serve({
      owner: Effect.fail(new IssuerUnavailable()),
      background: (id) => ({ ...auth.background(id), invoke: () => Effect.fail(new IssuerUnavailable()) })
    })
    const unavailable = new Unavailable({ dependency: "platform", retryAfterSeconds: null })
    for (const outage of [yield* down("GET", path, {}), yield* down("POST", "/tide/ingest", device)]) {
      assert.strictEqual(outage.status, 503)
      assert.deepStrictEqual(
        Schema.decodeUnknownSync(Unavailable)(yield* Effect.promise(() => outage.json())),
        unavailable
      )
    }
  }))
