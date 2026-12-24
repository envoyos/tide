/**
 * Browser-only draft reviews. Keep the single-use response out of application caches.
 * @stability unstable
 * @since 0.1.0
 */
import type { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import { type Approval, Inventory, type ReviewId, ReviewLink } from "@envoyos/tide-domain/review/Review"
import { Effect, Schema } from "effect"

const read = (path: string, init: RequestInit = {}) =>
  Effect.tryPromise({
    try: (signal) => fetch(path, { ...init, signal, cache: "no-store", credentials: "same-origin", redirect: "error" }),
    catch: () => "Couldn’t reach Tide."
  }).pipe(Effect.flatMap((response) => {
    if (response.ok) return Effect.succeed(response)
    if (response.status === 403) return Effect.fail("Sign in again and check Tide’s sharing permission in Console.")
    if (response.status === 404) return Effect.fail("This draft, image or link is no longer available.")
    if (response.status === 409) return Effect.fail("Reopen the draft to check its text and active links.")
    return Effect.fail("Couldn’t complete the request. Refresh the review list to check its status.")
  }))

const decode = <A, I>(schema: Schema.Codec<A, I>) => (response: Response) =>
  Effect.tryPromise(() => response.json()).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Schema.toCodecJson(schema))),
    Effect.mapError(() => "Couldn’t read Tide’s response. Refresh the review list.")
  )

const PREPARE_FAILED = "This image couldn’t be prepared. Try another image or share just the text."

// Render only the pixels the owner approves. This also flattens animation and strips EXIF.
const preview = (response: Response) =>
  Effect.acquireUseRelease(
    Effect.tryPromise({
      try: () => response.blob().then((blob) => createImageBitmap(blob)),
      catch: () => PREPARE_FAILED
    }),
    (image) =>
      Effect.try({
        try: () => {
          const canvas = document.createElement("canvas")
          const context = canvas.getContext("2d")
          if (!context) return undefined

          for (const side of [1200, 900, 600, 400]) {
            const scale = Math.min(1, side / Math.max(image.width, image.height))
            canvas.width = Math.max(1, Math.round(image.width * scale))
            canvas.height = Math.max(1, Math.round(image.height * scale))
            context.fillStyle = "#fff"
            context.fillRect(0, 0, canvas.width, canvas.height)
            context.drawImage(image, 0, 0, canvas.width, canvas.height)

            const prefix = "data:image/jpeg;base64,"
            const result = canvas.toDataURL("image/jpeg", 0.82)
            if (result.startsWith(prefix) && result.length - prefix.length <= 350000) return result.slice(prefix.length)
          }

          return undefined
        },
        catch: () => PREPARE_FAILED
      }).pipe(Effect.flatMap((jpeg) => jpeg === undefined ? Effect.fail(PREPARE_FAILED) : Effect.succeed(jpeg))),
    (image) => Effect.sync(() => image.close())
  )

/** @internal */
export const reviews = (suggestion: SuggestionId, csrf: string) => {
  const path = "/reviews/" + suggestion
  const headers = { "x-csrf": csrf, "content-type": "application/json" }

  return {
    list: read(path).pipe(Effect.flatMap(decode(Inventory))),
    publish: (approval: typeof Approval.Type) =>
      read(path, { method: "POST", headers, body: JSON.stringify(approval) }).pipe(Effect.flatMap(decode(ReviewLink))),
    revoke: (id: ReviewId, share: string) => read(path + "/" + id + "/" + share, { method: "DELETE", headers }),
    image: (id: MediaId) => read(path + "/images/" + id).pipe(Effect.flatMap(preview))
  }
}
