/**
 * Content-verified reads and writes across the public installed storage boundary.
 * @stability unstable
 * @since 0.0.1
 */
import * as Storage from "@envoyos/runtime/Storage"
import type { ObjectId } from "@envoyos/sdk/Identifiers"
import { Effect, Schema, Stream } from "effect"
import { createHash } from "node:crypto"

import type { StoredObject } from "./ObjectStorage.ts"
import type { files } from "./tables.ts"

/** @internal */
export class IntegrityError extends Schema.TaggedError<IntegrityError>()("IntegrityError", {}) {}

/** @internal */
export const write = Effect.fn("Tide.write")(
  function*(key: string, object: StoredObject, attempt: string, sha256: string, previousId?: ObjectId) {
    const { body, contentType } = object
    const input = {
      key: attempt,
      name: key.split("/").at(-1)!,
      mediaType: contentType,
      ...(previousId ? { previousId } : {})
    }
    if (body.length <= 1024 ** 2) return yield* Storage.upload("files", { ...input, body })

    return yield* Storage.uploadStream("files", { ...input, sha256, bytes: body.length }, Stream.succeed(body))
  }
)

/** @internal */
export const read = Effect.fn("Tide.read")(function*(
  row: Pick<typeof files.$inferSelect, "id" | "bytes" | "sha256" | "contentType">
) {
  const result = Buffer.alloc(row.bytes)
  for (let offset = 0; offset < row.bytes;) {
    const part = yield* Storage.readPart("files", row.id, offset)
    if (!part.body.length || part.bytes !== row.bytes || offset + part.body.length > row.bytes) {
      return yield* new IntegrityError()
    }
    offset += part.body.copy(result, offset)
  }
  if (createHash("sha256").update(result).digest("hex") !== row.sha256) return yield* new IntegrityError()
  return { body: result, contentType: row.contentType }
})
