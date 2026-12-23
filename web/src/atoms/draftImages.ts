import type { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import { TideApiClient } from "../lib/api/client.ts"
import { transfer } from "../lib/api/imageUpload.ts"
import { storageReactivityKey, suggestionsReactivityKey } from "../lib/api/reactivity.ts"

/** Short-lived links to a draft's images, in order, keyed by their ids joined with commas. */
export const draftImagesAtom = Atom.family((ids: string) =>
  TideApiClient.runtime.atom(
    TideApiClient.use((client) =>
      Effect.forEach(ids.split(","), (id) =>
        Effect.map(
          client.media.link({ params: { id: id as MediaId } }),
          (link) => ({ id: id as MediaId, url: link.url })
        ))
    )
  )
)

/** One image to add to a draft (at a thread's part `part`), and where to report how much has been sent (0 to 1). */
export interface ImageUpload {
  readonly id: SuggestionId
  readonly part: number
  readonly file: File
  readonly onProgress: (sent: number) => void
}

/**
 * Uploads one image to a draft: the server gives signed part URLs, the file goes straight to storage (its progress
 * reported as it sends), the server confirms it into the draft, and a link to show it comes back. One atom per upload
 * (`key`), so several run side by side.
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

      yield* client.suggestions.confirmMedia({
        params: { id: input.id, mediaId: upload.mediaId },
        payload: { part: input.part }
      })
      const link = yield* client.media.link({ params: { id: upload.mediaId } })
      return { id: upload.mediaId, url: link.url }
    }),
    { reactivityKeys: [suggestionsReactivityKey, storageReactivityKey] }
  )
)

/** Takes an image out of a draft and deletes it; a fresh atom for each removal (`useIsolatedWrite`). */
export const removeImageAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(input: { readonly id: SuggestionId; readonly mediaId: MediaId }) {
      const client = yield* TideApiClient
      yield* client.suggestions.removeMedia({ params: { id: input.id, mediaId: input.mediaId } })
    }),
    { reactivityKeys: [suggestionsReactivityKey, storageReactivityKey] }
  )
