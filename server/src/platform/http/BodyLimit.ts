// How large a request's body may be: 256 KiB, more than any of the API's payloads, raised only for the routes that
// need it (the extension's capture batches, a draft review's previews) and lowered for a tester's. A body declared larger is refused with 413 before anything
// reads it; one sent without its length is cut off at the limit while it is read.
import { PayloadTooLarge } from "@envoyos/tide-domain/Errors"
import * as ByteSize from "effect/ByteSize"
import * as Effect from "effect/Effect"
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerError from "effect/http/HttpServerError"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import * as Schema from "effect/Schema"

/**
 * The largest body a request may carry, unless its route raises it.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const BODY_LIMIT_BYTES = 256 * 1024

/**
 * The largest body a request to `path` may carry.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const bodyLimitOf = (path: string): number =>
  path === "/tide/ingest"
    ? 8 * 1024 * 1024
    // An approval carries up to four image previews (`Approval` in the domain).
    : /^\/tide\/reviews\/[^/]+$/.test(path)
    ? 2_100_000
    : path === "/trial/workspace"
    ? 32 * 1024
    : BODY_LIMIT_BYTES

/**
 * A request whose body is over its limit, as the domain's `PayloadTooLarge`.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const tooLarge = HttpServerResponse.jsonUnsafe(
  Schema.encodeSync(PayloadTooLarge)(new PayloadTooLarge()),
  { status: 413 }
)

/**
 * Whether `error` is a body that went over its limit while it was read.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isBodyTooLarge = (error: unknown): boolean =>
  HttpServerError.isHttpServerError(error) && error.reason._tag === "RequestParseError" &&
  error.reason.reason === "BodyTooLarge"

/**
 * The limit, for every route: refuses a declared length over it, and caps reading at it.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const BodyLimitMiddleware = HttpRouter.middleware(
  (httpEffect) =>
    Effect.gen(function*() {
      const request = yield* HttpServerRequest.HttpServerRequest
      const limit = bodyLimitOf(new URL(request.url, "http://local").pathname)
      const length = Number(request.headers["content-length"] ?? "0")
      if (!Number.isFinite(length) || length > limit) return tooLarge
      return yield* httpEffect.pipe(Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(limit)))
    })
).layer
