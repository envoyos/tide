/**
 * The made-up storage draft images and screenshots upload to, as Core's: an upload is reserved with its type, size and
 * SHA-256 and gets one signed URL per part, each part is PUT to its URL (`XMLHttpRequest`s to these URLs never leave
 * the tab, and report progress in a few steps as a real upload would), and confirming checks the bytes against the size
 * and digest, then keeps them in the tab's blob store (`blobs.ts`). Reservations last for the page, as an unconfirmed
 * upload expires on the server.
 * @stability unstable
 * @since 0.0.1
 */
import { MediaUpload } from "@envoyos/tide-domain/api/SuggestionsApi"
import { InvalidRequest } from "@envoyos/tide-domain/Errors"
import type { MediaId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"

import { putBlob } from "./blobs.ts"
import { previewId } from "./world/ids.ts"

const UPLOAD_PREFIX = "/__preview/upload/"

// Small, so an ordinary photo takes several parts.
const PART_SIZE = 1024 * 1024
const EXPIRES_MS = 15 * 60_000
const STEPS = 5
const STEP_MS = 150

interface Reservation {
  readonly contentType: string
  readonly bytes: number
  readonly sha256: string
  readonly parts: Array<Blob | undefined>
}

const sha256Of = async (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0"))
    .join("")

const reserved = new Map<string, Reservation>()

/**
 * Reserves an upload of `file`, as Core reserves one: a media id of its own and a URL for each part. The id is drawn at
 * random, not from the world's counter: a reload never plays a reservation again, and two tabs never share an id.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const reserveUpload = (
  file: { readonly contentType: string; readonly bytes: number; readonly sha256: string },
  now: number
): MediaUpload => {
  const mediaId = previewId("media", crypto.getRandomValues(new Uint32Array(1))[0]!) as MediaId
  const count = Math.max(1, Math.ceil(file.bytes / PART_SIZE))

  reserved.set(mediaId, { ...file, parts: Array.from({ length: count }) })

  const [first, ...rest] = Array.from({ length: count }, (_, index) => `${UPLOAD_PREFIX}${mediaId}/${index + 1}`)
  return new MediaUpload({
    mediaId,
    parts: [first!, ...rest],
    partSize: PART_SIZE,
    expiresAt: DateTime.makeUnsafe(now + EXPIRES_MS)
  })
}

/**
 * Publishes upload `mediaId` into the tab's blob store, as the server confirms one: `missing` while a part is unsent
 * (or nothing was reserved), `invalid`, and the upload forgotten, when its bytes aren't the size and digest declared.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const confirmUpload = Effect.fnUntraced(function*(mediaId: string) {
  const upload = reserved.get(mediaId)
  if (upload === undefined || upload.parts.includes(undefined)) {
    return yield* new InvalidRequest({ field: "media", problem: "missing" })
  }

  reserved.delete(mediaId)
  const file = new Blob(upload.parts as Array<Blob>, { type: upload.contentType })
  const digest = yield* Effect.promise(() => file.arrayBuffer().then(sha256Of))
  if (file.size !== upload.bytes || digest !== upload.sha256) {
    return yield* new InvalidRequest({ field: "media", problem: "invalid" })
  }

  yield* Effect.promise(() => putBlob(mediaId, file))
})

// Answers one part's PUT: the bytes kept with the reservation, then progress in steps, then success; a part of no
// reservation is refused, as an unknown signed URL is.
const answer = (request: XMLHttpRequest, path: string, part: Blob) => {
  const [mediaId = "", index = ""] = path.split("/")
  const upload = reserved.get(mediaId)
  const at = Number(index) - 1
  const known = upload !== undefined && at >= 0 && at < upload.parts.length
  if (known) upload.parts[at] = part

  let step = 0

  const tick = () => {
    step++
    request.upload.onprogress?.call(
      request,
      new ProgressEvent("progress", {
        lengthComputable: true,
        loaded: Math.round(part.size * step / STEPS),
        total: part.size
      })
    )

    if (step < STEPS) return void setTimeout(tick, STEP_MS)

    Object.defineProperty(request, "status", { configurable: true, value: known ? 200 : 404 })
    request.onload?.(new ProgressEvent("load"))
  }

  setTimeout(tick, STEP_MS)
}

/**
 * Answers `XMLHttpRequest` PUTs to the made-up storage's URLs from the tab's reservations; every other request goes out
 * as usual. Call it once a page.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export const fakeUploads = () => {
  const open = XMLHttpRequest.prototype.open
  const send = XMLHttpRequest.prototype.send
  const target = new WeakMap<XMLHttpRequest, string>()

  XMLHttpRequest.prototype.open = function(
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    ...rest: Array<unknown>
  ) {
    const path = new URL(url, window.location.href).pathname
    if (method === "PUT" && path.startsWith(UPLOAD_PREFIX)) target.set(this, path.slice(UPLOAD_PREFIX.length))

    return (open as (...args: Array<unknown>) => void).call(this, method, url, ...rest)
  }

  XMLHttpRequest.prototype.send = function(this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
    const path = target.get(this)
    if (path === undefined || !(body instanceof Blob)) return send.call(this, body)

    answer(this, path, body)
  }
}
