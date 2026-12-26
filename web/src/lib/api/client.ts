/**
 * The typed Tide API client, for everything but Ask (`features/ask/atoms/client.ts`). Every request goes to the bound connection's origin with its CSRF token and the contract
 * version, and a 401 outside the session check has the session read again.
 * @stability unstable
 * @since 0.0.1
 */
import { credentials } from "@envoyos/sdk/Client"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
import { CoreApi } from "@envoyos/tide-domain/CoreApi"
import * as Effect from "effect/Effect"
import { flow } from "effect/Function"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientRequest from "effect/http/HttpClientRequest"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { Atom } from "effect/reactivity"
import * as AtomHttpApi from "effect/reactivity/AtomHttpApi"
import * as Reactivity from "effect/reactivity/Reactivity"

import { sessionReactivityKey } from "./reactivity.ts"

/**
 * Where the API is and the CSRF token it takes, set when a grant binds; `null` before then, and any request dies
 * without it.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const apiConnectionAtom = Atom.make<{ readonly origin: string; readonly csrf: string } | null>(null).pipe(
  Atom.keepAlive
)

/**
 * How a client of any part of Tide's API reaches it: the bound connection, the contract version, and the session read
 * again on a 401.
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const transport = {
  httpClient: (get: Atom.AtomContext) => {
    const connection = get(apiConnectionAtom)
    if (!connection) return Layer.effect(HttpClient.HttpClient, Effect.die("Missing Tide API connection"))

    return Layer.effect(
      HttpClient.HttpClient,
      Effect.map(
        HttpClient.HttpClient,
        (client) =>
          credentials(client).pipe(
            HttpClient.mapRequest(HttpClientRequest.prependUrl(connection.origin)),
            HttpClient.mapRequest(HttpClientRequest.setHeader("x-csrf", connection.csrf))
          )
      )
    ).pipe(Layer.provide(FetchHttpClient.layer))
  },
  transformClient: flow(
    HttpClient.mapRequest(HttpClientRequest.setHeader(contractVersionHeader, String(ContractVersion))),
    HttpClient.tap((response) =>
      Effect.gen(function*() {
        if (response.status !== 401 || new URL(response.request.url).pathname === "/tide/auth/session") return

        const reactivity = yield* Effect.serviceOption(Reactivity.Reactivity)
        if (Option.isSome(reactivity)) reactivity.value.invalidateUnsafe([sessionReactivityKey])
      })
    )
  )
}

const Client = AtomHttpApi.Service<TideApiClient>()("@envoyos/tide-web/TideApiClient", { api: CoreApi, ...transport })

// Back on a screen left minutes ago, its queries still hold what they read, so it shows that instead of a skeleton.
// Live events and the reconnect refresh invalidate what changed, so a kept result is no staler than a mounted one;
// past `staleTime` it reads again in the background on mount, as often as the registry's 30 s idle time did. Memory is
// bounded: only queries some screen read in the last five minutes stay, each at most a page.
/**
 * How long a query is kept after the last screen leaves it, and when it is read again on mount.
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const queryLifetime = { timeToLive: "5 minutes", staleTime: "30 seconds" } as const

// TypeScript can't follow the endpoint generics through a forwarding call; the signature stays `Client.query`'s.
const untypedQuery = Client.query as (group: string, endpoint: string, request: object) => never

/**
 * The atom client for Tide's API. Its queries keep their results for five minutes after the last screen leaves them and
 * read again in the background on mount once they are 30 seconds old.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class TideApiClient extends Client {
  static override readonly query: typeof Client.query = (group, endpoint, request) =>
    untypedQuery(group, endpoint, { ...queryLifetime, ...request })
}
