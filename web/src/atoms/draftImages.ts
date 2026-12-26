/**
 * A draft's images: short-lived links to show them, and the atoms that upload and remove them.
 * @stability unstable
 * @since 0.0.1
 */
import { MediaId, type SuggestionId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { transfer } from "../lib/api/imageUpload.ts"
import { storageReactivityKey, suggestionsReactivityKey } from "../lib/api/reactivity.ts"

/**
 * Short-lived links to a draft's images, in order, keyed by their ids joined with commas.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const draftImagesAtom = Atom.family((ids: string) =>
  TideApiClient.runtime.atom(
    TideApiClient.use((client) =>
      Effect.forEach(ids.split(","), (joined) => {
        const id = MediaId.make(joined)
        return Effect.map(client.media.link({ params: { id } }), (link) => ({ id, url: link.url }))
      })
    )
  )
)

/**
 * One image to add to a draft (at a thread's part `part`), and where to report how much has been sent (0 to 1).
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ImageUpload {
  readonly id: SuggestionId
  readonly part: number
  readonly file: File
  readonly onProgress: (sent: number) => void
}

/**
 * Uploads one image to a draft: the server gives signed part URLs, the file goes straight to storage (its progress
 * reported as it sends), the server confirms it into the draft, and a link to show it comes back. One atom per upload
 * (`key`), so several run side by side. Interrupting it aborts the transfer. Once confirmation starts, an image that
 * doesn't come back (the link fails, or it is interrupted) is taken out of the draft again, so another try can't attach
 * it twice.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const uploadImageAtom = Atom.family((_key: string) =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: ImageUpload) {
      const client = yield* TideApiClient
      const { sha256Of, uploadImage } = yield* transfer

      const contentType = input.file.type as "image/png" | "image/jpeg" | "image/webp" | "image/gif"
      const upload = yield* client.suggestions.upload({
        params: { id: input.id },
        payload: { contentType, bytes: input.file.size, sha256: yield* sha256Of(input.file) }
      })

      yield* uploadImage(upload, input.file, input.onProgress)

      const params = { id: input.id, mediaId: upload.mediaId }

      return yield* Effect.gen(function*() {
        yield* client.suggestions.confirmMedia({ params, payload: { part: input.part } })

        const link = yield* client.media.link({ params: { id: upload.mediaId } })
        return { id: upload.mediaId, url: link.url }
      }).pipe(
        Effect.onExit((exit) =>
          Exit.isSuccess(exit) ? Effect.void : Effect.ignore(client.suggestions.removeMedia({ params }))
        )
      )
    }),
    { reactivityKeys: [suggestionsReactivityKey, storageReactivityKey] }
  )
)

/**
 * Builds an atom that takes an image out of a draft and deletes it. Make a fresh one for each removal
 * (`useIsolatedWrite`).
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const removeImageAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: { readonly id: SuggestionId; readonly mediaId: MediaId }) {
      const client = yield* TideApiClient
      yield* client.suggestions.removeMedia({ params: { id: input.id, mediaId: input.mediaId } })
    }),
    { reactivityKeys: [suggestionsReactivityKey, storageReactivityKey] }
  )
