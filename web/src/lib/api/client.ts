import { credentials } from "@envoyos/sdk/Client"
import { TideApi } from "@envoyos/tide-domain/Api"
import { ContractVersion, contractVersionHeader } from "@envoyos/tide-domain/ContractVersion"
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

/** The signed-in user refetches when this key is invalidated: signing in, and any request answered 401. */
export const sessionReactivityKey = "session"

/** Queries tagged with this key refetch after the live stream reconnects, so missed events never leave stale data. */
export const liveReactivityKey = "live"

export const storageReactivityKey = "storage"

export const devicesReactivityKey = "devices"

/** The accounts and their overviews (followers, last capture). */
export const accountsReactivityKey = "accounts"

/** The user's settings. */
export const settingsReactivityKey = "settings"

/** Suggestions, in any list or detail. */
export const suggestionsReactivityKey = "suggestions"

/** Week plans: scheduled and posted posts. */
export const planReactivityKey = "plan"

/** Memory: its entries and their history. */
export const memoryReactivityKey = "memory"

/** The agent's cycles. */
export const cyclesReactivityKey = "cycles"

/** The server's models: their status and spend, which every Ask turn adds to. */
export const modelsReactivityKey = "models"

/** Who waits for an answer, and their stats: People's waiting list and Home's slot, the lists and a person's page. */
export const peopleReactivityKey = "people"

/** Own posts' tags: a post's story and What works by tag. */
export const postTagsReactivityKey = "postTags"

/** The posts captures add: the Library's searches, a post and its thread. */
export const libraryReactivityKey = "library"

export const apiConnectionAtom = Atom.make<{ readonly origin: string; readonly csrf: string } | null>(null).pipe(
  Atom.keepAlive
)

const Client = AtomHttpApi.Service<TideApiClient>()("@envoyos/tide-web/TideApiClient", {
  api: TideApi,
  httpClient: (get) => {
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
})

// Back on a screen left minutes ago, its queries still hold what they read, so it shows that instead of a skeleton.
// Live events and the reconnect refresh invalidate what changed, so a kept result is no staler than a mounted one;
// past `staleTime` it reads again in the background on mount, as often as the registry's 30 s idle time did. Memory is
// bounded: only queries some screen read in the last five minutes stay, each at most a page.
const queryTimeToLive = "5 minutes"
const queryStaleTime = "30 seconds"

// TypeScript can't follow the endpoint generics through a forwarding call; the signature stays `Client.query`'s.
const untypedQuery = Client.query as (group: string, endpoint: string, request: object) => never

export class TideApiClient extends Client {
  static override readonly query: typeof Client.query = (group, endpoint, request) =>
    untypedQuery(group, endpoint, { timeToLive: queryTimeToLive, staleTime: queryStaleTime, ...request })
}
