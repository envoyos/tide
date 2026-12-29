/**
 * Browser sessions and Tide device credentials have separate trust boundaries.
 * @stability unstable
 * @since 0.0.1
 */
import { type installed, InstalledSession } from "@envoyos/runtime/Installed"
import { PrincipalId } from "@envoyos/sdk/Identifiers"
import { sessionCookie } from "@envoyos/tide-domain/Auth"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { Effect, Redacted, Schema, Stream } from "effect"
import { HttpBody, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { fromString, toUUID } from "typeid-js"

import { Devices } from "../../modules/devices/Devices.ts"
import { LiveCredentials } from "./Caller.ts"

// Only Chromium gives the extension the fixed origin of its manifest's key. WebKit browsers (Orion on iPhone) make one up,
// may send "null" or leave it out, so the origin only tells an extension from a website. The pairing code or the device
// token is what lets a caller in.
const website = (from: string | undefined) => from !== undefined && /^https?:/i.test(from)

const extensionPaths = new Set([
  "POST /tide/devices/pair",
  "GET /tide/devices/me",
  "POST /tide/ingest",
  "GET /tide/overlay",
  "GET /tide/ask/conversations",
  "POST /tide/ask/conversations",
  "POST /tide/ask/run",
  "POST /tide/ask/check"
])

const allowed = (method: string, path: string) =>
  extensionPaths.has(method + " " + path) ||
  // Ask on X shows the post it is about.
  (method === "GET" && /^\/tide\/library\/posts\/\d+$/.test(path)) ||
  (method === "GET" && /^\/tide\/ask\/conversations\/[\w-]+$/.test(path)) ||
  (method === "POST" && /^\/tide\/ask\/conversations\/[\w-]+\/angles\/[\w-]+\/keep$/.test(path))

const deny = HttpServerResponse.empty({ status: 403 })
const noStore = HttpServerResponse.setHeaders({ "cache-control": "no-store", "referrer-policy": "no-referrer" })
// The issuer or the background service can't answer now: the declared error, so a client decodes it and retries.
const unavailable = HttpServerResponse.jsonUnsafe(
  Schema.encodeSync(Unavailable)(new Unavailable({ dependency: "platform", retryAfterSeconds: null })),
  { status: 503 }
)

/**
 * Allow extensions, never other websites, the declared methods with a pairing code or a device token, in the current
 * wire protocol.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const ingress = (
  origin: string,
  auth: Pick<Effect.Success<ReturnType<typeof installed>>, "owner" | "background">
) => {
  const corsFor = (from: string | undefined) =>
    HttpServerResponse.setHeaders({
      ...(from === undefined ? {} : { "access-control-allow-origin": from }),
      "access-control-allow-methods": "GET, POST",
      // Extensions up to 0.1.0-beta.4 send `x-tide-extension`.
      "access-control-allow-headers":
        "authorization, content-type, idempotency-key, x-contract-version, x-tide-extension",
      vary: "Origin"
    })

  const preflight = HttpRouter.add("OPTIONS", "/tide/*", (request) => {
    const path = new URL(request.url, origin).pathname
    const method = request.headers["access-control-request-method"] ?? ""
    const { origin: from } = request.headers

    return Effect.succeed(
      from !== undefined && !website(from) && allowed(method, path)
        ? corsFor(from)(HttpServerResponse.empty({ status: 204 }))
        : deny
    )
  })

  const middleware = HttpRouter.middleware(Effect.gen(function*() {
    const credentials = yield* LiveCredentials
    const devices = yield* Devices

    return (route) => Effect.gen(function*() {
      const request = yield* HttpServerRequest.HttpServerRequest
      const path = new URL(request.url, origin).pathname
      const { authorization, origin: from, host } = request.headers
      const session = request.cookies[sessionCookie.key]
      const pair = path === "/tide/devices/pair"
      const cors = corsFor(from)

      if ("https://" + host !== origin || (session !== undefined && authorization !== undefined)) return deny

      const extensionRequest = pair || authorization?.startsWith("Bearer tide_extension_") ||
        (from !== undefined && from !== origin)
      if (extensionRequest) {
        if (website(from) || session !== undefined || !allowed(request.method, path)) return deny
        if (pair ? authorization !== undefined : !authorization?.startsWith("Bearer tide_extension_")) return deny
        if (request.headers[contractVersionHeader] !== String(ContractVersion)) {
          return cors(HttpServerResponse.jsonUnsafe(
            { _tag: "ClientOutdated", serverVersion: ContractVersion },
            { status: 426 }
          ))
        }

        if (pair) return cors(noStore(yield* route))
      }

      if (authorization !== undefined) {
        const principal = yield* Effect.result(credentials.resolve(request))

        // Invalid credentials still count against the address-based limiter.
        if (principal._tag === "Failure") {
          const response = noStore(yield* route)
          return extensionRequest ? cors(response) : response
        }

        const backend = auth.background(PrincipalId.make(toUUID(fromString(principal.success.id, "user"))))
        let revision = 0
        if (path === "/tide/ingest" && request.method === "POST") {
          const current = yield* backend.invoke("services.background", "revision", null).pipe(
            Effect.flatMap(Schema.decodeUnknownEffect(Schema.Int)),
            Effect.result
          )
          if (current._tag === "Failure" || current.success < 1) {
            return cors(noStore(unavailable))
          }
          revision = current.success
        }
        const session = { ...backend, revision }
        const response = noStore(yield* Effect.provideService(route, InstalledSession, session))
        const result = extensionRequest ? cors(response) : response
        const { body } = result

        if (body._tag !== "Stream") return result

        const revoked = Effect.gen(function*() {
          while (true) {
            yield* Effect.sleep("5 seconds")
            const current = yield* Effect.result(devices.live(Redacted.make(authorization.slice("Bearer ".length))))
            // Nothing can revoke a device while the database is down: keep streaming and check again.
            if (current._tag === "Failure") {
              yield* Effect.logWarning("A streaming device couldn't be checked", current.failure)
              continue
            }
            if (current.success._tag === "None") return
          }
        })
        const stream = body.stream.pipe(
          Stream.provideService(InstalledSession, session),
          Stream.interruptWhen(revoked)
        )

        return HttpServerResponse.setBody(result, HttpBody.stream(stream, body.contentType, body.contentLength))
      }

      if (path === "/tide/version") return noStore(yield* route)

      const result = yield* Effect.result(auth.owner)
      if (result._tag === "Failure") {
        return noStore(
          result.failure._tag === "AccessDenied"
            ? HttpServerResponse.jsonUnsafe({ _tag: "Unauthenticated" }, { status: 401 })
            : unavailable
        )
      }

      const response = noStore(yield* Effect.provideService(route, InstalledSession, result.success))
      const { body } = response

      if (body._tag !== "Stream") return response

      const stream = body.stream.pipe(
        Stream.provideService(InstalledSession, result.success),
        Stream.interruptWhen(result.success.revoked)
      )

      return HttpServerResponse.setBody(response, HttpBody.stream(stream, body.contentType, body.contentLength))
    })
  })).layer

  return { preflight, middleware }
}
