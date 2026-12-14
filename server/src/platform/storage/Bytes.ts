/**
 * Content-verified transfers across the public installed storage boundary.
 * @stability unstable
 * @since 0.0.1
 */
import * as Storage from "@envoyos/runtime/Storage"
import { Effect, Schema } from "effect"
import { HttpBody, HttpClient, HttpClientRequest } from "effect/http"
import { createHash } from "node:crypto"

import type { StoredObject } from "./ObjectStorage.ts"
import type { files } from "./tables.ts"

/** @internal */
export class IntegrityError extends Schema.TaggedError<IntegrityError>()("IntegrityError", {}) {}

/** @internal */
export const write = Effect.fn("Tide.write")(
  function*(key: string, object: StoredObject, attempt: string, sha256: string, previousId?: string) {
    const { body, contentType } = object
    const input = {
      key: attempt,
      name: key.split("/").at(-1)!,
      mediaType: contentType,
      ...(previousId ? { previousId } : {})
    }
    if (body.length <= 1024 ** 2) return yield* Storage.upload("files", { ...input, body })

    const transfer = yield* Storage.reserve("files", { ...input, sha256, bytes: body.length })
    if (transfer.partSize <= 0 || transfer.sha256 !== sha256 || transfer.bytes !== body.length) {
      return yield* new IntegrityError()
    }
    const client = yield* HttpClient.HttpClient
    for (let offset = 0, number = 1; offset < body.length; offset += transfer.partSize, number++) {
      if (transfer.received.includes(number)) continue
      const { url } = yield* Storage.sign("files", transfer.id, number)
      const part = body.subarray(offset, offset + transfer.partSize)
      const response = yield* client.execute(HttpClientRequest.put(url, { body: HttpBody.uint8Array(part) }))
      if (response.status < 200 || response.status >= 300) return yield* new IntegrityError()
    }
    return yield* Storage.publish("files", transfer.id)
  }
)

/** @internal */
export const read = Effect.fn("Tide.read")(function*(row: typeof files.$inferSelect) {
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
