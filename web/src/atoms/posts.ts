/**
 * The posts suggestions answer, as their rows read them.
 * @stability unstable
 * @since 0.0.1
 */
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import * as Effect from "effect/Effect"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"

/**
 * The post a reply or quote answers, as tide captured it; `null` when tide never saw it. It stays for 30 seconds after
 * its last reader unmounts, so an Undo still shows it.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const targetPostAtom = Atom.family((id: XPostId) =>
  // Keep the answered post through the Undo window, even when its last row unmounts.
  TideApiClient.runtime.atom(
    TideApiClient.use((client) => client.library.get({ params: { id } })).pipe(
      Effect.map((detail) => detail.card),
      Effect.catchTag("NotFound", () => Effect.succeed(null))
    )
  ).pipe(Atom.setIdleTTL("30 seconds"))
)

const NO_TARGET = Atom.make(AsyncResult.success<PostCard | null>(null))

/**
 * Selects a suggestion's target post atom, or one that holds `null` at once for a suggestion that answers nothing.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const targetOfAtom = (suggestion: Pick<Suggestion, "targetPostId">) =>
  suggestion.targetPostId === null ? NO_TARGET : targetPostAtom(suggestion.targetPostId)

/**
 * Whether the target posts of these suggestions (their ids joined with commas) have all been read, found or not: a list
 * waits for them so its cards don't grow under the reader when a target lands. A failed read counts as read. Read every
 * atom before checking readiness so the requests start together.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const targetsReadAtom = Atom.family((ids: string) =>
  Atom.make((get) =>
    ids === "" ||
    ids.split(",").map((id) => get(targetPostAtom(id as XPostId))).every((post) => !AsyncResult.isInitial(post))
  )
)
