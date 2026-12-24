import type { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Effect } from "effect"

import { UploadFailed } from "./imageUpload.ts"

/** The file's SHA-256 in lowercase hex: storage publishes only bytes matching the digest declared up front. */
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

/** PUT the file's parts to their signed URLs in order, and interrupt the transfer if its caller stops waiting. */
export function uploadImage(upload: MediaUpload, file: File, onProgress?: (fraction: number) => void) {
  return Effect.forEach(upload.parts, (url, index) => {
    const start = index * upload.partSize

    return putPart(url, file.slice(start, start + upload.partSize), (sent) => {
      if (file.size > 0) onProgress?.((start + sent) / file.size)
    })
  }, { discard: true })
}
