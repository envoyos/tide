/**
 * The picture a reviewer sees of a draft's image.
 * @stability unstable
 * @since 0.1.0
 */
import { Data, Effect } from "effect"

/**
 * The browser can't read or shrink this image.
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class ImageUnprepared extends Data.TaggedError("ImageUnprepared")<{ readonly cause?: unknown }> {}

const LARGEST = 350_000
const PREFIX = "data:image/jpeg;base64,"

const draw = (image: ImageBitmap) => {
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

    const result = canvas.toDataURL("image/jpeg", 0.82)
    if (result.startsWith(PREFIX) && result.length - PREFIX.length <= LARGEST) return result.slice(PREFIX.length)
  }

  return undefined
}

/**
 * Draws `bytes` as a JPEG (base64) small enough to approve. Only the pixels the owner approves leave: drawing flattens
 * an animation and strips EXIF.
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const previewImage = (bytes: Uint8Array): Effect.Effect<string, ImageUnprepared> =>
  Effect.acquireUseRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(new Blob([new Uint8Array(bytes)])),
      catch: (cause) => new ImageUnprepared({ cause })
    }),
    (image) =>
      Effect.try({ try: () => draw(image), catch: (cause) => new ImageUnprepared({ cause }) }).pipe(
        Effect.flatMap((jpeg) => jpeg === undefined ? Effect.fail(new ImageUnprepared({})) : Effect.succeed(jpeg))
      ),
    (image) => Effect.sync(() => image.close())
  )
