// Gzipped batches, unzipped and zipped on libuv's thread pool through Node's zlib streams: a batch of many megabytes
// never holds the event loop the API, the outbox and the worker share.
import * as NodeStream from "@effect/platform-node/NodeStream"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"
import { createGunzip, createGzip } from "node:zlib"

/**
 * A body that isn't gzip (`invalid`), or unzips past the most its reader takes (`tooLarge`).
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class GzipError extends Schema.TaggedError<GzipError>("@envoyos/tide-server/Gzip/GzipError")("GzipError", {
  reason: Schema.Literals(["invalid", "tooLarge"])
}) {}

/**
 * The UTF-8 text of a gzipped `body`, refused as `tooLarge` once it unzips past `maxBytes`.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const gunzipText = (body: Uint8Array, maxBytes?: number): Effect.Effect<string, GzipError> =>
  NodeStream.toString(() => createGunzip().end(body), {
    maxBytes,
    onError: (error) => new GzipError({ reason: error instanceof NodeStream.MaxBytesError ? "tooLarge" : "invalid" })
  })

/**
 * `text`, gzipped as it streams: each piece is zipped while the next is made, so a large body is never built whole.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const gzipText = (text: Stream.Stream<string>): Effect.Effect<Uint8Array> =>
  text.pipe(
    NodeStream.pipeThroughSimple(createGzip),
    Stream.runCollect,
    Effect.map((chunks) => Buffer.concat(chunks)),
    // Zipping text in memory has no failure a caller can act on.
    Effect.orDie
  )
