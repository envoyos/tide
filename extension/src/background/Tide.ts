// tide's API as the extension calls it: the shared `TideApi` contract, so the server and the extension never disagree
// on a route or a payload, at the connection's server, with its device token (none while pairing).
import { TideApi } from "@envoyos/tide-domain/Api"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as HttpApiClient from "effect/http-api/HttpApiClient"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientError from "effect/http/HttpClientError"
import * as HttpClientRequest from "effect/http/HttpClientRequest"
import type * as HttpClientResponse from "effect/http/HttpClientResponse"
import * as Layer from "effect/Layer"
import type * as Redacted from "effect/Redacted"
import * as Schema from "effect/Schema"

/** Where tide is and the device token to call it with. */
export const Connection = Schema.Struct({
  serverUrl: Schema.String,
  token: Schema.RedactedFromValue(Schema.String, { label: "device token" })
})

export type Connection = typeof Connection.Type

const makeClient = (serverUrl: string, token: Redacted.Redacted<string> | null) =>
  HttpApiClient.make(TideApi, {
    baseUrl: serverUrl,
    transformClient: HttpClient.mapRequest((request) => {
      const versioned = HttpClientRequest.setHeaders(request, {
        ...(typeof chrome === "undefined" ? {} : { "x-tide-extension": "chrome-extension://" + chrome.runtime.id }),
        [contractVersionHeader]: String(ContractVersion)
      })
      return token === null ? versioned : HttpClientRequest.bearerToken(versioned, token)
    })
  })

// Tide answers with JSON or an event stream. HTML is what stands in front of it: a sign-in page, a proxy whose Tide is
// down, a Wi-Fi's page. Read as Tide's, its 200 would drop captures as stored and its 401 would unpair the browser. A
// proxy's 413 still says the upload is too large.
const answeredByTide = (response: HttpClientResponse.HttpClientResponse) =>
  response.status !== 413 && (response.headers["content-type"] ?? "").startsWith("text/html")
    ? Effect.fail(
      new HttpClientError.HttpClientError({
        reason: new HttpClientError.TransportError({
          request: response.request,
          description: `A page answered in Tide's place with ${response.status}`
        })
      })
    )
    : Effect.succeed(response)

/** A typed client of tide's API. */
export type TideClient = Effect.Success<ReturnType<typeof makeClient>>

/** Makes typed clients of tide's API, one per connection. */
export class Tide extends Context.Service<Tide, {
  readonly client: (connection: Connection) => Effect.Effect<TideClient>
  /** A client with no token, for redeeming a pairing code. */
  readonly anonymous: (serverUrl: string) => Effect.Effect<TideClient>
}>()("@envoyos/tide-extension/Tide") {
  static readonly layer = Layer.effect(
    Tide,
    Effect.gen(function*() {
      // Chromium can send site cookies to hosts granted to an extension, even with same-origin credentials.
      const http = HttpClient.transformResponse(
        yield* HttpClient.HttpClient,
        (response) =>
          response.pipe(
            Effect.provideService(FetchHttpClient.RequestInit, { credentials: "omit", redirect: "error" }),
            Effect.flatMap(answeredByTide)
          )
      )

      return Tide.of({
        client: (connection) =>
          makeClient(connection.serverUrl, connection.token).pipe(Effect.provideService(HttpClient.HttpClient, http)),
        anonymous: (serverUrl) => makeClient(serverUrl, null).pipe(Effect.provideService(HttpClient.HttpClient, http))
      })
    })
  )
}
