import { ContractCheck, DefectReporting, MalformedIds, RequestLimits } from "@envoyos/tide-domain/Contract"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
import { ClientOutdated, Internal, NotFound, PayloadTooLarge, Unavailable } from "@envoyos/tide-domain/Errors"
import * as ByteSize from "effect/ByteSize"
import * as Effect from "effect/Effect"
import * as HttpApiMiddleware from "effect/http-api/HttpApiMiddleware"
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as Layer from "effect/Layer"
import { randomUUID } from "node:crypto"

import { outageOf } from "../Outage.ts"
import { bodyLimitOf, isBodyTooLarge } from "./BodyLimit.ts"

/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const ContractCheckLive = Layer.succeed(
  ContractCheck,
  (httpEffect) =>
    Effect.gen(function*() {
      const request = yield* HttpServerRequest.HttpServerRequest
      const clientVersion = request.headers[contractVersionHeader]
      if (clientVersion !== undefined && clientVersion !== String(ContractVersion)) {
        return yield* new ClientOutdated({ serverVersion: ContractVersion })
      }
      return yield* httpEffect
    })
)

// Only path params: a malformed query or body is the caller's mistake (400), a malformed path id names no record.
/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MalformedIdsLive = HttpApiMiddleware.layerSchemaErrorTransform(
  MalformedIds,
  (error) =>
    Effect.gen(function*() {
      if (error.kind !== "Params") return yield* Effect.fail(error)
      const { params } = yield* HttpRouter.RouteContext
      const issue = error.cause.issue
      const pointer = issue._tag === "Pointer" ?
        issue :
        issue._tag === "Composite" ?
        issue.issues.find((child) => child._tag === "Pointer") :
        undefined
      const name = pointer === undefined ? Object.keys(params)[0] : String(pointer.path[0])
      const id = (name === undefined ? undefined : params[name]) ?? ""
      const prefix = id.lastIndexOf("_")
      return yield* new NotFound({ resource: prefix > 0 ? id.slice(0, prefix) : name ?? "resource", id })
    })
)

/**
 * The request limits run in front of the API (`withRequestLimits` in `roles/Api.ts`), so a refused request never
 * reaches it. Inside, only a body sent without its length is left: reading it stops at the route's limit. The limit is set
 * here because an endpoint runs with the services its layer was built with, the runtime's 8 MiB limit among them, over
 * whatever a router middleware provides.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const RequestLimitsLive = Layer.succeed(RequestLimits, (httpEffect) =>
  Effect.gen(function*() {
    const request = yield* HttpServerRequest.HttpServerRequest
    const limit = bodyLimitOf(new URL(request.url, "http://local").pathname)

    return yield* httpEffect.pipe(
      Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(limit)),
      Effect.catchDefect((defect) => isBodyTooLarge(defect) ? Effect.fail(new PayloadTooLarge()) : Effect.die(defect))
    )
  }))

/**
 * Answers a defect: one that an outage of the database, Core or storage caused (`outageOf`) as `Unavailable`, so the
 * client retries, and anything else as `Internal`, logged with the cause under a new request id.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const DefectReportingLive = Layer.succeed(DefectReporting, (request) =>
  request.pipe(
    Effect.catchDefect((defect) =>
      Effect.gen(function*() {
        const dependency = outageOf(defect)
        if (dependency !== undefined) {
          yield* Effect.logWarning("A dependency was unavailable for a request", defect).pipe(
            Effect.annotateLogs({ dependency })
          )
          return yield* new Unavailable({ dependency, retryAfterSeconds: null })
        }
        const requestId = randomUUID()
        yield* Effect.logError("Tide request failed", defect).pipe(Effect.annotateLogs({ requestId }))

        return yield* new Internal({ requestId })
      })
    )
  ))
