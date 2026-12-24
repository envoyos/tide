/**
 * Moving an image's bytes to storage: the digest the server checks, then the signed part uploads.
 * @stability unstable
 * @since 0.0.1
 */
import type { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Effect } from "effect"

import { UploadFailed } from "./imageUpload.ts"

/**
 * Hashes the file to SHA-256 in lowercase hex: storage publishes only bytes matching the digest declared up front.
 * Fails with `UploadFailed` (status 0) when the file can't be read.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const sha256Of = (file: Blob) =>
  Effect.tryPromise({
    try: () => file.arrayBuffer().then((bytes) => crypto.subtle.digest("SHA-256", bytes)),
    catch: () => new UploadFailed({ status: 0 })
  }).pipe(
    Effect.map((digest) =>
      Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("")
    )
  )

// fetch can't report what it has sent; XMLHttpRequest can. The signed URL is the only authority, so the request
// carries no cookies or CSRF token.
const putPart = (url: string, part: Blob, onSent: (bytes: number) => void) =>
  Effect.callback<void, UploadFailed>((resume) => {
    const request = new XMLHttpRequest()
    request.open("PUT", url)

    request.upload.onprogress = (event) => onSent(event.loaded)
    request.onload = () =>
      resume(
        request.status >= 200 && request.status < 300
          ? Effect.void
          : Effect.fail(new UploadFailed({ status: request.status }))
      )
    request.onerror = () => resume(Effect.fail(new UploadFailed({ status: 0 })))

    request.send(part)

    return Effect.sync(() => request.abort())
  })

/**
 * Puts the file's parts to their signed URLs in order, reporting the share sent from 0 to 1. A refused part fails with
 * `UploadFailed`, and interrupting it aborts the part in flight.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export function uploadImage(upload: MediaUpload, file: File, onProgress?: (fraction: number) => void) {
  return Effect.forEach(upload.parts, (url, index) => {
    const start = index * upload.partSize

    return putPart(url, file.slice(start, start + upload.partSize), (sent) => {
      if (file.size > 0) onProgress?.((start + sent) / file.size)
    })
  }, { discard: true })
}
