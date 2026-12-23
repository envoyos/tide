/**
 * The owner uses the installed browser session. Only the signed resolver serves Core.
 * @stability unstable
 * @since 0.1.0
 */
import { type installed, InstalledSession } from "@envoyos/runtime/Installed"
import { documentResolver } from "@envoyos/runtime/Sharing"
import { MediaId, SuggestionId, UserId } from "@envoyos/tide-domain/Ids"
import { Approval, Inventory, ReviewId, ReviewLink } from "@envoyos/tide-domain/review/Review"
import { Config, Effect, Layer, Schema } from "effect"
import * as ByteSize from "effect/ByteSize"
import { HttpIncomingMessage, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { fromUUID } from "typeid-js"

import { approveReview, resolveReview, ReviewError, reviewImage, reviewInventory, withdrawReview } from "./Reviews.ts"

type Owner = Effect.Success<ReturnType<typeof installed>>["owner"]
const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "cross-origin-resource-policy": "same-origin",
  "content-security-policy": "default-src 'none'; sandbox"
}
const failure = (status: number) => HttpServerResponse.empty({ status, headers })
const uuid = Schema.is(Schema.String.check(Schema.isUUID()))
const decode = Schema.decodeUnknownEffect(Approval, { onExcessProperty: "error" })
const encodeInventory = Schema.encodeEffect(Schema.toCodecJson(Inventory))
const encodeLink = Schema.encodeEffect(Schema.toCodecJson(ReviewLink))

/** @internal */
export const reviewRoutes = (owner: Owner) =>
  Layer.unwrap(Effect.gen(function*() {
    const enabled = yield* Config.Boolean("TIDE_DRAFT_REVIEWS").pipe(Config.withDefault(false))

    const protect = <E extends { readonly _tag: string }, R>(
      action: (
        source: Parameters<typeof reviewInventory>[0],
        params: Readonly<Record<string, string | undefined>>
      ) => Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>
    ) =>
      Effect.gen(function*() {
        const request = yield* HttpServerRequest.HttpServerRequest
        if (request.headers.authorization) return failure(403)
        const session = yield* owner
        if (session.actor.kind !== "owner") return failure(403)
        const params = yield* HttpRouter.params
        if (!Schema.is(SuggestionId)(params.suggestion)) return failure(404)
        const source = {
          userId: UserId.make(fromUUID(session.actor.id, "user")),
          suggestionId: params.suggestion
        }
        return yield* action(source, params).pipe(Effect.provideService(InstalledSession, session))
      }).pipe(
        Effect.catch((error) =>
          Effect.succeed(
            failure(error instanceof ReviewError ? error.status : error._tag === "AccessDenied" ? 403 : 503)
          )
        ),
        Effect.catchDefect(() => Effect.logError("Draft review request failed").pipe(Effect.as(failure(503))))
      )

    const root = "/reviews/:suggestion"
    return Layer.mergeAll(
      documentResolver((resource, id) => enabled ? resolveReview(resource, id) : Effect.succeed(undefined)),
      HttpRouter.add(
        "GET",
        root,
        protect((source) => Effect.gen(function*() {
          return HttpServerResponse.jsonUnsafe(yield* encodeInventory(yield* reviewInventory(source, enabled)), {
            headers
          })
        }))
      ),
      HttpRouter.add(
        "GET",
        "/reviews/:suggestion/images/:media",
        protect((source, { media }) => Effect.gen(function*() {
          if (!enabled || !Schema.is(MediaId)(media)) return failure(404)
          const image = yield* reviewImage(source, media)
          return HttpServerResponse.uint8Array(image.body, { contentType: image.contentType, headers })
        }))
      ),
      HttpRouter.add(
        "POST",
        root,
        protect((source) => Effect.gen(function*() {
          if (!enabled) return failure(403)
          const request = yield* HttpServerRequest.HttpServerRequest
          const approval = yield* request.json.pipe(
            Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(2_100_000)),
            Effect.flatMap(decode),
            Effect.mapError(() => new ReviewError({ status: 400 }))
          )
          return HttpServerResponse.jsonUnsafe(yield* encodeLink(yield* approveReview(source, approval)), {
            status: 201,
            headers
          })
        }))
      ),
      HttpRouter.add(
        "DELETE",
        "/reviews/:suggestion/:id/:share",
        protect((source, { id, share }) => Effect.gen(function*() {
          if (!Schema.is(ReviewId)(id) || !uuid(share)) return failure(404)
          yield* withdrawReview(source, id, share)
          return HttpServerResponse.empty({ status: 204, headers })
        }))
      )
    )
  }))
