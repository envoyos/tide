/**
 * Starts preview mode in a tab: the mock server behind `fetch`, fake uploads and sharing, the suggestion drip and the
 * god mode panel.
 * @stability unstable
 * @since 0.0.1
 */
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"
import * as Effect from "effect/Effect"

import { ACTIONS } from "./actions.ts"
import { areaOf } from "./network.ts"
import { mountPanel } from "./panel/mount.tsx"
import { mockApi } from "./server/MockApi.ts"
import { reviewsHandler } from "./server/reviews.ts"
import { fakeSharing } from "./sharing.tsx"
import { createPreviewStore } from "./store.ts"
import { fakeUploads } from "./uploads.ts"
import type { ScenarioId } from "./world/cast.ts"
import { arriveSuggestion } from "./world/toggles.ts"

const NORMAL_MS = 300
const SLOW_MS = 2_500
const DRIP_MS = 30_000
const DRIP_KINDS: ReadonlyArray<SuggestionKind> = ["reply", "post", "quote", "thread", "mentionReply"]

/**
 * Installs preview mode for `scenario`. Every `/tide/` and `/reviews/` request is answered by the mock server after the
 * delay, hang or failure the panel sets for its area; any other request goes out as usual. Call it once a page.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export const install = (scenario: ScenarioId) => {
  const store = createPreviewStore(scenario, ACTIONS)
  const api = mockApi(store)
  const reviews = reviewsHandler(store)
  const realFetch = window.fetch.bind(window)

  // The preview's one way into its mock server: every Tide request the app makes passes through here.
  window.fetch = (input, init) => {
    const request = new Request(input, init)
    const path = new URL(request.url).pathname

    // Draft reviews sit outside the API, as on the server.
    const handler = path.startsWith("/tide/")
      ? Effect.promise(() => api.handler(request))
      : path.startsWith("/reviews/")
      ? reviews(request)
      : undefined
    if (handler === undefined) return realFetch(input, init)

    const area = areaOf(request.method, path)
    const mode = area === undefined ? "normal" : store.settings.network[area] ?? "normal"
    const answer = mode === "loading"
      ? Effect.never
      : mode === "error"
      ? Effect.fail(new TypeError("Failed to fetch (preview: this area is set to fail)"))
      : Effect.sleep(mode === "slow" ? SLOW_MS : NORMAL_MS).pipe(Effect.andThen(handler))

    return Effect.runPromise(answer)
  }

  fakeUploads()
  fakeSharing()

  let dripped = 0
  setInterval(() => {
    if (!store.settings.drip) return
    store.act(arriveSuggestion(null, DRIP_KINDS[dripped++ % DRIP_KINDS.length]!, Date.now()))
  }, DRIP_MS)

  mountPanel()
}
