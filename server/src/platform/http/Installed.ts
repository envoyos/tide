import { installed, InstalledSession } from "@envoyos/runtime/Installed"
import type { Manifest } from "@envoyos/sdk/Application"
import { DefectReporting } from "@envoyos/tide-domain/Contract"
import { Internal } from "@envoyos/tide-domain/Errors"
import { MediaId, UserId } from "@envoyos/tide-domain/Ids"
import { Config, Effect, Layer, Schema } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { bootstrapRoute } from "../../modules/auth/Bootstrap.ts"
import { StoredMedia } from "../../modules/media/StoredMedia.ts"
import { reviewRoutes } from "../../modules/review/Routes.ts"
import { trialRoutes } from "../../modules/trial/Routes.ts"
import { ApiRoutes } from "../../roles/Api.ts"
import { mediaRoutes } from "../storage/Transfers.ts"
import { ingress } from "./Ingress.ts"

/**
 * Mount the installed login flow next to the API. Only Tide knows the extension paths.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const tideHttp = Effect.fn("Tide.http")(function*(manifest: Manifest) {
  const testers = yield* Config.Boolean("TIDE_TESTERS").pipe(Config.withDefault(false))
  const auth = yield* installed(manifest, { allowGuests: testers })
  const origin = yield* Config.NonEmptyString("ENVOYOS_ORIGIN")
  const extension = yield* Config.schema(
    Schema.String.check(Schema.isPattern(/^chrome-extension:\/\/[a-p]{32}$/)),
    "TIDE_EXTENSION_ORIGIN"
  ).pipe(Config.withDefault(""))
  const { preflight, middleware } = ingress(origin, extension, auth)

  const images = HttpRouter.add(
    "GET",
    "/images/:id",
    Effect.gen(function*() {
      const { id } = yield* HttpRouter.params
      if (!Schema.is(MediaId)(id)) return HttpServerResponse.empty({ status: 404 })
      const session = yield* auth.owner
      const user = UserId.make(fromUUID(session.actor.id, "user"))
      const link = yield* (yield* StoredMedia).link(user, id).pipe(Effect.provideService(InstalledSession, session))
      return HttpServerResponse.redirect(link.url, {
        headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" }
      })
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed(
          HttpServerResponse.empty({
            status: error._tag === "AccessDenied" ? 401 : error._tag === "NotFound" ? 404 : 503
          })
        )
      )
    )
  )
  const defects = Layer.succeed(DefectReporting, (request) =>
    request.pipe(
      Effect.catchDefect(() => Effect.gen(function*() {
        const requestId = randomUUID()
        yield* Effect.logError("Tide request failed").pipe(Effect.annotateLogs({ requestId }))

        return yield* new Internal({ requestId })
      }))
    ))

  return {
    background: auth.background,
    routes: Layer.mergeAll(
      auth.routes,
      bootstrapRoute(auth.owner),
      images,
      mediaRoutes.pipe(Layer.provide(auth.protect)),
      trialRoutes(auth),
      reviewRoutes(auth.owner),
      preflight,
      ApiRoutes.pipe(Layer.provide(middleware))
    ),
    access: defects
  }
})
