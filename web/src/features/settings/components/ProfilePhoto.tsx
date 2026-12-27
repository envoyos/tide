/**
 * The profile photo control: upload, replace or remove, re-encoded in the browser before it is sent.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import { Conflict } from "@envoyos/tide-domain/Errors"
import { Button } from "@envoyos/tide-ui/button"
import { CameraIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"
import * as Cause from "effect/Cause"
import * as Data from "effect/Data"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ChangeEvent, useCallback, useRef, useState } from "react"

import { profilePhotoAtom } from "../../../atoms/session.ts"
import { ProfileAvatar } from "../../../components/ProfileAvatar.tsx"
import { TideApiClient } from "../../../lib/api/client.ts"
import { sessionReactivityKey } from "../../../lib/api/reactivity.ts"

const formats = ["image/jpeg", "image/png", "image/webp"]

class ImageUnreadable extends Data.TaggedError("ImageUnreadable") {}

// Re-encoding strips location metadata and keeps even a large source photo within the API's body limit.
const squarePhoto = (file: File) =>
  Effect.acquireUseRelease(
    Effect.tryPromise({ try: () => createImageBitmap(file), catch: () => new ImageUnreadable() }),
    (bitmap) =>
      Effect.gen(function*() {
        const canvas = yield* Effect.try({
          try: () => {
            const side = Math.min(bitmap.width, bitmap.height)
            const square = document.createElement("canvas")
            square.width = square.height = 256

            const context = square.getContext("2d")
            if (!context) throw new Error("Canvas unavailable")

            context.fillStyle = "#fff"
            context.fillRect(0, 0, 256, 256)
            context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256)

            return square
          },
          catch: () => new ImageUnreadable()
        })

        const jpeg = yield* Effect.callback<Blob, ImageUnreadable>((resume) =>
          canvas.toBlob(
            (blob) => resume(blob ? Effect.succeed(blob) : Effect.fail(new ImageUnreadable())),
            "image/jpeg",
            0.88
          )
        )
        const bytes = yield* Effect.tryPromise({ try: () => jpeg.arrayBuffer(), catch: () => new ImageUnreadable() })

        return new Uint8Array(bytes)
      }),
    (bitmap) => Effect.sync(() => bitmap.close())
  )

// The photo is re-encoded inside the write, so a slow encode and the request share one pending state.
const savePhotoAtom = TideApiClient.runtime.fn(
  Effect.fnUntraced(function*(file: File | null) {
    const client = yield* TideApiClient
    const image = file ? yield* squarePhoto(file) : null

    return yield* client.me.setPhoto({ payload: { image } })
  }),
  { reactivityKeys: [sessionReactivityKey] }
)

/**
 * Shows the profile photo with upload and remove buttons. Takes a JPG, PNG or WebP up to 10 MB, crops it square to 256
 * pixels as a JPEG before sending, and reports each failure in a toast.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ProfilePhoto({ name }: { readonly name: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const photo = useAtomValue(profilePhotoAtom)
  const retry = useAtomRefresh(profilePhotoAtom)
  const save = useAtomSet(savePhotoAtom, { mode: "promiseExit" })
  const choose = useCallback(() => input.current?.click(), [])

  const update = useCallback((file: File | null) => {
    if (file && (!formats.includes(file.type) || file.size > 10 * 1024 * 1024)) {
      toast.error({ title: "Choose a JPG, PNG or WebP up to 10 MB." })
      return Promise.resolve()
    }

    setBusy(true)

    return save(file).then((exit) => {
      setBusy(false)
      if (Exit.isSuccess(exit)) {
        toast.success({ title: file ? "Photo updated" : "Photo removed" })
        return
      }

      const error = Cause.squash(exit.cause)
      toast.error({
        title: error instanceof ImageUnreadable
          ? "Couldn't read that image. Choose another photo."
          : error instanceof Conflict && error.reason === "storageFull"
          ? "Free some storage before saving your photo."
          : "Couldn't save your photo. Try again."
      })
    })
  }, [save])

  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (file) void update(file)
  }, [update])

  const remove = useCallback(() => void update(null), [update])
  const hasPhoto = AsyncResult.isSuccess(photo) && photo.value.image !== null

  return (
    <div className="flex items-center gap-4 py-4">
      <ProfileAvatar name={name} size="xl" />
      <div className="grid gap-2">
        <input type="file" ref={input} hidden accept={formats.join(",")} aria-label="Profile photo" onChange={change} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={choose} loading={busy} disabled={busy}>
            <CameraIcon />
            {hasPhoto ? "Change photo" : "Upload photo"}
          </Button>
          {hasPhoto && <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>Remove</Button>}
          {AsyncResult.isFailure(photo) && (
            <Button size="sm" variant="ghost" onClick={retry}>Retry loading photo</Button>
          )}
        </div>
        <p className="text-[13px] text-fg-muted">JPG, PNG or WebP up to 10 MB.</p>
      </div>
    </div>
  )
}
