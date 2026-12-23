// Core's side of the installed protocol, for tests that answer the runtime's issuer requests themselves.
import { type Decision, decisionDomain, proofKeyDomain } from "@envoyos/sdk/Installation"
import type * as HttpClientRequest from "effect/http/HttpClientRequest"
import * as HttpClientResponse from "effect/http/HttpClientResponse"
import { createHash, createHmac } from "node:crypto"

/** The key Core signs decisions and document requests with, derived from the installation credential. */
export const proofKey = (credential: string) =>
  createHmac("sha256", credential).update(proofKeyDomain).digest("base64url")

/**
 * The signed reply to `Authorize` for the app token `token`. The shortest TTL the schema allows, one millisecond,
 * keeps the runtime from reusing the decision, so every check reads the fake issuer's current state.
 */
export const authorization = (
  credential: string,
  token: string,
  decision: Omit<typeof Decision.Encoded, "token" | "issued" | "ttl">
) => {
  const body = JSON.stringify({
    ...decision,
    token: createHash("sha256").update(token).digest("base64url"),
    issued: Date.now(),
    ttl: 1
  })

  return { body, proof: createHmac("sha256", proofKey(credential)).update(decisionDomain + body).digest("base64url") }
}

/** Holds the process's revocation watch open without sending a frame. */
export const watch = (request: HttpClientRequest.HttpClientRequest) =>
  HttpClientResponse.fromWeb(
    request,
    new Response(new ReadableStream(), { headers: { "content-type": "application/x-ndjson" } })
  )
