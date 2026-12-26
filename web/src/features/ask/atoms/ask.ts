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

import { queryLifetime } from "../../../lib/api/client.ts"
import { transfer } from "../../../lib/api/imageUpload.ts"
import {
  askReactivityKey,
  liveReactivityKey,
  modelsReactivityKey,
  storageReactivityKey,
  suggestionsReactivityKey
} from "../../../lib/api/reactivity.ts"
import { pagedList } from "../../../lib/paging.ts"
import { AskClient } from "./client.ts"

/**
 * Where the listed conversations started: tide or Telegram, the extension on X, or anywhere.
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const askSources = ["outsideX", "extension", "all"] as const

/**
 * Past conversations, newest first, page by page: every one, or those of one origin.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const conversationsAtom = pagedList((source: typeof askSources[number], token) =>
  AskClient.query("ask", "conversations", {
    ...queryLifetime,
    query: { pageSize: 30, ...(source === "all" ? {} : { source }), ...token },
    reactivityKeys: [askReactivityKey, liveReactivityKey]
  })
)

/**
 * Builds an atom of a conversation with every message. Make a fresh one each time a conversation opens: it is read once,
 * and the turns streamed after it are added to what it read, so one read again would show them twice.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const threadAtom = (id: ConversationId) =>
  AskClient.runtime.atom(Effect.gen(function*() {
    const client = yield* AskClient

    return yield* client.ask.thread({ params: { id } })
  })).pipe(Atom.setIdleTTL(0))

/**
 * Starts a conversation on the web, about a subject and for an account when given.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const startAtom = AskClient.runtime.fn(
  Effect.fnUntraced(function*(
    input: { readonly account?: AccountId; readonly subject?: Subject; readonly intent?: "repurpose" }
  ) {
    const client = yield* AskClient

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
  AskClient.runtime.fn(
    Effect.fnUntraced(function*(id: ConversationId) {
      const client = yield* AskClient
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
export const cancelRunAtom = AskClient.mutation("ask", "cancel")

/**
 * Keeps one angle as a suggestion (with `open`, X's link to post it; with `edited`, the owner's version); a fresh atom
 * for each keep.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const keepAngleAtom = () =>
  AskClient.runtime.fn(
    Effect.fnUntraced(function*(input: {
      readonly conversation: ConversationId
      readonly angle: AngleId
      readonly open: boolean
      readonly edited?: Draft
      readonly account?: AccountId
    }) {
      const client = yield* AskClient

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
export const runAtom = AskClient.runtime.fn(
  Effect.fnUntraced(function*(run: {
    readonly input: AgUiSchema.RunAgentInput
    readonly onEvent: (event: AgUiSchema.Event) => void
  }) {
    const client = yield* AskClient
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
export const uploadScreenshotAtom = AskClient.runtime.fn(
  Effect.fnUntraced(function*(file: File) {
    const client = yield* AskClient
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
