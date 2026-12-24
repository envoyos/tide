/**
 * Ask tide: past conversations, one read whole, a turn run over AG-UI, angles kept and screenshots uploaded. Each
 * change names the keys it refreshes.
 * @stability unstable
 * @since 0.0.1
 */
import type { AngleId } from "@envoyos/tide-domain/ask/Angles"
import type { Subject } from "@envoyos/tide-domain/ask/Conversation"
import type { AccountId, ConversationId } from "@envoyos/tide-domain/Ids"
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import type * as AgUiSchema from "effect/ai/AgUiSchema"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import * as Stream from "effect/Stream"

import { TideApiClient } from "../../../lib/api/client.ts"
import { transfer } from "../../../lib/api/imageUpload.ts"
import {
  askReactivityKey,
  liveReactivityKey,
  modelsReactivityKey,
  storageReactivityKey,
  suggestionsReactivityKey
} from "../../../lib/api/reactivity.ts"
import { pageOfKey, pagesFamily } from "../../../lib/paging.ts"

const conversationsPageAtom = Atom.family((key: string) => {
  const { query, token } = pageOfKey(key)

  return TideApiClient.query("ask", "conversations", {
    query: {
      pageSize: 30,
      ...(query === "outsideX" || query === "extension" ? { source: query } : {}),
      ...(token ? { pageToken: token } : {})
    },
    reactivityKeys: [askReactivityKey, liveReactivityKey]
  })
})

/**
 * Past conversations, newest first, page by page, for `usePaged` by origin.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const conversationsAtom = { page: conversationsPageAtom, pages: pagesFamily(conversationsPageAtom) }

/**
 * A conversation with every message, read once when it opens; a run then adds to it as it streams.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const threadAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(id: ConversationId) {
    const client = yield* TideApiClient

    return yield* client.ask.thread({ params: { id } })
  })
)

/**
 * Starts a conversation on the web, about a subject and for an account when given.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const startAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(
    input: { readonly account?: AccountId; readonly subject?: Subject; readonly intent?: "repurpose" }
  ) {
    const client = yield* TideApiClient

    return yield* client.ask.start({ payload: { surface: "web", ...input } })
  }),
  { reactivityKeys: [askReactivityKey] }
)

// Deleting and keeping are fresh atoms, one per write (`useIsolatedWrite`): two writes to one shared atom interrupt the
// first and hand both callers the second's result.

/**
 * Deletes a conversation; a fresh atom for each delete.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const deleteAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: ConversationId) {
      const client = yield* TideApiClient
      yield* client.ask.delete({ params: { id } })
    }),
    { reactivityKeys: [askReactivityKey] }
  )

/**
 * Cancels the run streaming now. A run that already ended fails with `NotFound`.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const cancelRunAtom = TideApiClient.mutation("ask", "cancel")

/**
 * Keeps one angle as a suggestion (with `open`, X's link to post it; with `edited`, the owner's version); a fresh atom
 * for each keep.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const keepAngleAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: {
      readonly conversation: ConversationId
      readonly angle: AngleId
      readonly open: boolean
      readonly edited?: Draft
      readonly account?: AccountId
    }) {
      const client = yield* TideApiClient

      return yield* client.ask.keepAngle({
        params: { id: input.conversation, angleId: input.angle },
        payload: {
          open: input.open,
          ...(input.edited === undefined ? {} : { edited: input.edited }),
          ...(input.account === undefined ? {} : { account: input.account })
        }
      })
    }),
    { reactivityKeys: [suggestionsReactivityKey] }
  )

/**
 * One turn over AG-UI: posts the input, then hands each event of its stream to `onEvent` until the run ends. Fails
 * before the stream opens when the server refuses the turn (`InvalidRequest` on `runId` for a second one while one
 * runs).
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const runAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(run: {
    readonly input: AgUiSchema.RunAgentInput
    readonly onEvent: (event: AgUiSchema.Event) => void
  }) {
    const client = yield* TideApiClient
    const response = yield* client.ask.run({ payload: run.input })
    yield* Stream.runForEach(response.body, (event) => Effect.sync(() => run.onEvent(event)))
  }),
  { reactivityKeys: [askReactivityKey, modelsReactivityKey] }
)

/**
 * Uploads a screenshot for a subject: signed part URLs from the server, the file straight to storage, then confirmed.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const uploadScreenshotAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(file: File) {
    const client = yield* TideApiClient
    const { sha256Of, uploadImage } = yield* transfer
    const contentType = file.type as "image/png" | "image/jpeg" | "image/webp"
    const upload = yield* client.ask.uploadScreenshot({
      payload: { contentType, bytes: file.size, sha256: yield* sha256Of(file) }
    })
    yield* uploadImage(upload, file)
    yield* client.ask.confirmScreenshot({ params: { mediaId: upload.mediaId } })

    return upload.mediaId
  }),
  { reactivityKeys: [storageReactivityKey] }
)
