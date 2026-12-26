import { assert, it } from "@effect/vitest"
import { IssuerUnavailable } from "@envoyos/runtime/Installed"
import { DefectReporting } from "@envoyos/tide-domain/Contract"
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core"
import { Cause, Effect, Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import * as HttpApi from "effect/http-api/HttpApi"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as SqlError from "effect/sql/SqlError"

import { DefectReportingLive } from "../../../../src/platform/http/Contract.ts"

const Api = HttpApi.make("defects")
  .add(
    HttpApiGroup.make("failing").add(
      HttpApiEndpoint.get("outage", "/outage"),
      HttpApiEndpoint.get("core", "/core"),
      HttpApiEndpoint.get("bug", "/bug")
    )
  )
  .middleware(DefectReporting)

const failedQuery = (reason: SqlError.SqlErrorReason) =>
  new EffectDrizzleQueryError({ query: "select 1", params: [], cause: Cause.fail(new SqlError.SqlError({ reason })) })

it.effect("answers a defect an outage caused as Unavailable and any other defect as Internal", () =>
  Effect.gen(function*() {
    const handlers = HttpApiBuilder.group(Api, "failing", (handlers) =>
      handlers
        .handle("outage", () => Effect.die(failedQuery(new SqlError.ConnectionError({ cause: new Error("gone") }))))
        .handle("core", () => Effect.die(new IssuerUnavailable()))
        .handle("bug", () => Effect.die(failedQuery(new SqlError.SqlSyntaxError({ cause: new Error("typo") })))))
    const app = HttpApiBuilder.layer(Api).pipe(
      Layer.provide(handlers.pipe(Layer.provideMerge(DefectReportingLive))),
      Layer.provide(HttpServer.layerServices)
    )
    const { dispose, handler } = HttpRouter.toWebHandler(app, { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(dispose))
    const get = (path: string) =>
      Effect.promise(async () => {
        const response = await handler(new Request("https://tide.example.org" + path))
        return { status: response.status, body: await response.json() as Record<string, unknown> }
      })

    const outage = yield* get("/outage")
    const core = yield* get("/core")
    const bug = yield* get("/bug")

    assert.deepStrictEqual(outage, {
      status: 503,
      body: { _tag: "Unavailable", dependency: "database", retryAfterSeconds: null }
    })
    assert.deepStrictEqual(core, {
      status: 503,
      body: { _tag: "Unavailable", dependency: "platform", retryAfterSeconds: null }
    })
    assert.strictEqual(bug.status, 500)
    assert.strictEqual(bug.body._tag, "Internal")
  }))
