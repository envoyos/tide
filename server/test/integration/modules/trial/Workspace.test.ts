import { assert, it } from "@effect/vitest"
import { Exchange } from "@envoyos/sdk/Installation"
import { TideApi } from "@envoyos/tide-domain/Api"
import { ContractVersion } from "@envoyos/tide-domain/Contract"
import { TrialSession } from "@envoyos/tide-domain/trial/Workspace"
import { eq } from "drizzle-orm"
import { ConfigProvider, Effect, Layer, Schema } from "effect"
import { layerWebCrypto } from "effect/crypto/Digest"
import { HttpClient, HttpClientResponse, HttpRouter, HttpServer } from "effect/http"
import { randomUUID } from "node:crypto"
import { fromString, fromUUID, toUUID } from "typeid-js"

import { application } from "../../../../src/Application.ts"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { trialWorkspaces } from "../../../../src/modules/trial/tables.ts"
import { expireTrials } from "../../../../src/modules/trial/Workspace.ts"
import { users } from "../../../../src/modules/users/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { Idempotency } from "../../../../src/platform/http/Idempotency.ts"
import { tideHttp } from "../../../../src/platform/http/Installed.ts"
import { RateLimiterLive } from "../../../../src/platform/ratelimit/RateLimits.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const origin = "https://tide.example.org"
const issuer = "https://api.example.org"
const path = "/trial/workspace"
const bootstrap = "/auth/bootstrap?contract=" + ContractVersion
const csrf = randomUUID()
const decode = (response: Response) =>
  Effect.promise(() => response.json()).pipe(Effect.flatMap(Schema.decodeUnknownEffect(TrialSession)))

it.live(
  "separates invitations, denies the production API and rechecks pending writes before commit",
  () =>
    Effect.gen(function*() {
      const db = yield* Database
      const { user } = yield* ownerFixture
      const owner = toUUID(fromString(user.id, "user"))
      yield* (yield* Accounts).create(user.id, accountInput("owner_canary"))
      const guest = randomUUID()
      const installation = randomUUID()
      const grant = (id: string) => ({
        id,
        workspace: "test-" + id,
        tester: true,
        expires: Date.now() + 60000,
        actions: ["trial.read", "trial.write"],
        revision: 1
      })
      const first = grant(randomUUID())
      const second = grant(randomUUID())
      let current = first
      let actor = guest
      let revoked = false
      let writes = 0
      let revokeOnCommit = false
      let external = 0
      const client = HttpClient.make((request) => Effect.sync(() => {
        assert.strictEqual(request.url, issuer + "/installed/session")
        if (request.body._tag !== "Uint8Array") return assert.fail("Missing session request")
        const input = Schema.decodeUnknownSync(Schema.fromJsonString(Exchange))(
          new TextDecoder().decode(request.body.body)
        )
        const reply = (output: object) =>
          HttpClientResponse.fromWeb(
            request,
            Response.json({ installation, origin, issuer, application: "tide", _tag: input._tag, ...output })
          )
        if (input._tag === "Session") {
          if (input.token.startsWith("owner")) {
            return reply({ actor: { id: owner, kind: "owner", fresh: true }, csrf, name: "Tide", revision: 1 })
          }
          if (revoked) return HttpClientResponse.fromWeb(request, new Response(null, { status: 401 }))
          return reply({
            actor: { id: actor, kind: "guest", fresh: false },
            csrf,
            name: "Tide",
            revision: 1,
            grant: current
          })
        }
        if (input._tag === "Check") {
          if (input.operation === "trial.write" && ++writes === 2 && revokeOnCommit) revoked = true
          return reply({ decision: revoked ? "deny" : "allow", reason: "test", source: "test" })
        }
        external++
        return assert.fail("No provider or background calls from a trial")
      }))
      const start = Effect.fnUntraced(function*(enabled: boolean) {
        const config = ConfigProvider.layer(ConfigProvider.fromUnknown({
          ENVOYOS_ISSUER: issuer,
          ENVOYOS_ORIGIN: origin,
          ENVOYOS_INSTALLATION: installation,
          ENVOYOS_CREDENTIAL: randomUUID(),
          TIDE_AUDIT_IP_SALT: randomUUID(),
          ...(enabled ? { TIDE_TESTERS: "true" } : {})
        }))
        const { routes, access } = yield* tideHttp(application).pipe(
          Effect.provideService(HttpClient.HttpClient, client),
          Effect.provide(config)
        )
        const { handler, dispose } = HttpRouter.toWebHandler(
          routes.pipe(
            Layer.provideMerge([access, RateLimiterLive, Idempotency.layer]),
            Layer.provideMerge([TestFeatures, config, layerWebCrypto, HttpServer.layerServices])
          ),
          { disableLogger: true }
        )
        yield* Effect.addFinalizer(() => Effect.promise(dispose))
        return (route: string, method = "GET", body?: unknown, identity = "guest", proof: string = csrf) =>
          Effect.promise(() => handler(new Request(origin + route, {
            method,
            headers: {
              host: new URL(origin).host,
              origin,
              "content-type": "application/json",
              "x-csrf": proof,
              cookie: "__Host-installed=" + identity.padEnd(43, "0")
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) })
          })))
      })
      const disabled = yield* start(false)
      assert.strictEqual((yield* disabled(path)).status, 403)
      const ownerData = yield* disabled(bootstrap, "GET", undefined, "owner")
      assert.strictEqual(ownerData.status, 200)
      assert.include(yield* Effect.promise(() => ownerData.text()), "owner_canary")
      const request = yield* start(true)
      assert.strictEqual((yield* request(path, "GET", undefined, "owner")).status, 403)
      assert.strictEqual((yield* request(bootstrap)).status, 401)
      for (const group of Object.values(TideApi.groups)) {
        for (const endpoint of Object.values(group.endpoints)) {
          const route = endpoint.path.replace(/:[\w]+/g, "account_01jd0w43k7ey5bkc3d4sygx3qx")
          const response = yield* request(route, endpoint.method)
          assert.strictEqual(
            response.status,
            route === "/tide/version" ? 200 : route === "/tide/devices/pair" ? 403 : 401,
            route
          )
          assert.notInclude(yield* Effect.promise(() => response.text()), "owner_canary")
        }
      }
      for (
        const [route, method, status] of [
          ["/images/media_01jd0w43k7ey5bkc3d4sygx3qx", "GET", 401],
          ["/reviews/private", "GET", 403],
          ["/transfers/private", "GET", 403],
          ["/transfers/private", "PUT", 403]
        ] as const
      ) assert.strictEqual((yield* request(route, method)).status, status, route)
      const load = () => request(path).pipe(Effect.flatMap(decode), Effect.map((result) => result.workspace))
      const initial = yield* load()
      const draft = { ...initial.drafts[0]!, text: "tester canary" }
      const edit = { id: first.id, revision: 0, change: { action: "save", draft } }
      assert.strictEqual((yield* request(path, "POST", edit, "guest", "wrong")).status, 401)
      assert.strictEqual((yield* request(path, "POST", { ...edit, owner })).status, 400)
      const parallel = yield* Effect.all([request(path, "POST", edit), request(path, "POST", edit)], { concurrency: 2 })
      assert.deepStrictEqual(parallel.map((r) => r.status).sort(), [200, 409])
      assert.strictEqual((yield* load()).drafts[0]?.text, draft.text)
      current = second
      assert.deepStrictEqual((yield* load()).revision, 0)
      assert.strictEqual((yield* request(path, "POST", edit)).status, 403)
      current = first
      actor = randomUUID()
      assert.notInclude(JSON.stringify(yield* load()), draft.text)
      actor = guest
      current = { ...first, actions: ["trial.read"] }
      assert.isFalse((yield* load()).writable)
      assert.strictEqual((yield* request(path, "POST", edit)).status, 403)
      for (const invalid of [
        { ...first, tester: false, workspace: "family" },
        { ...first, expires: 1 },
        { ...first, workspace: second.workspace }
      ]) {
        current = invalid
        assert.strictEqual((yield* request(path)).status, 403)
      }
      current = first
      writes = 0
      revokeOnCommit = true
      assert.strictEqual((yield* request(path, "POST", { ...edit, revision: 1 })).status, 403)
      assert.strictEqual((yield* request(path)).status, 401)
      const rows = () => db.select().from(trialWorkspaces).where(eq(trialWorkspaces.installation, installation))
      assert.strictEqual((yield* rows()).find((r) => r.actor === guest && r.grant === first.id)?.revision, 1)
      yield* db.update(trialWorkspaces).set({ expires: 1 }).where(eq(trialWorkspaces.grant, first.id))
      yield* expireTrials
      assert.deepStrictEqual((yield* rows()).map((r) => r.grant), [second.id])
      assert.deepStrictEqual(
        yield* db.select().from(users).where(eq(users.id, fromUUID(guest, "user") as `user_${string}`)),
        []
      )
      assert.strictEqual(external, 0)
      assert.strictEqual((yield* request(bootstrap, "GET", undefined, "owner")).status, 200)
    }).pipe(Effect.provide(TestFeatures))
)
