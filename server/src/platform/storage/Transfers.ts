/**
 * One-use upload tickets stage bytes until the product validates the image.
 * @stability unstable
 * @since 0.0.1
 */
import { and, eq, gt, isNull } from "drizzle-orm"
import { ByteSize, Clock, Effect } from "effect"
import { HttpIncomingMessage, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { createHash } from "node:crypto"

import { Database } from "../db/Database.ts"
import { DatabaseError, mapDatabaseErrors } from "../db/DatabaseError.ts"
import { ObjectStorage } from "./ObjectStorage.ts"
import { isStorageOutage } from "./StorageError.ts"
import { transfers } from "./tables.ts"

const transfer = Effect.gen(function*() {
  const db = yield* Database
  const request = yield* HttpServerRequest.HttpServerRequest
  if (request.method !== "PUT" && request.method !== "GET") return HttpServerResponse.empty({ status: 405 })
  const digest = createHash("sha256").update(request.url.split("/").at(-1) ?? "").digest("hex")
  const valid = (now: number) =>
    and(
      eq(transfers.digest, digest),
      gt(transfers.expires, now),
      eq(transfers.upload, request.method === "PUT" ? 1 : 0)
    )
  const [row] = yield* db.select().from(transfers).where(valid(yield* Clock.currentTimeMillis))
  if (!row) return HttpServerResponse.empty({ status: 404 })

  if (request.method === "PUT") {
    if (
      request.headers["content-type"] !== row.contentType || Number(request.headers["content-length"]) !== row.bytes
    ) return HttpServerResponse.empty({ status: 400 })
    if (row.body !== null) return HttpServerResponse.empty({ status: 409 })
    const quota = yield* (yield* ObjectStorage).quota(row.key.split("/")[1]!)
    if (quota.stored + quota.reserved > quota.limit) return HttpServerResponse.empty({ status: 409 })

    const body = yield* request.arrayBuffer.pipe(
      Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(row.bytes))
    )
    if (body.byteLength !== row.bytes) return HttpServerResponse.empty({ status: 400 })

    const updated = yield* db.update(transfers).set({ body: Buffer.from(body).toString("base64") }).where(
      and(valid(yield* Clock.currentTimeMillis), isNull(transfers.body))
    ).returning({ digest: transfers.digest })
    return HttpServerResponse.empty({ status: updated.length ? 200 : 409 })
  }

  const file = yield* (yield* ObjectStorage).get(row.key)
  if (
    file._tag === "None" ||
    !(yield* db.select({ digest: transfers.digest }).from(transfers).where(valid(yield* Clock.currentTimeMillis)))
      .length
  ) {
    return HttpServerResponse.empty({ status: 404 })
  }
  return HttpServerResponse.uint8Array(file.value.body, {
    contentType: file.value.contentType,
    headers: {
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox"
    }
  })
}).pipe(
  mapDatabaseErrors,
  Effect.catch((error) => {
    // A body that can't be read answers for itself (400, or 413 over the ticket's size).
    if (error._tag === "HttpServerError") return Effect.fail(error)
    const outage = error instanceof DatabaseError ? error.isRetryable : isStorageOutage(error)
    if (!outage) return Effect.die(error)
    return Effect.logWarning("A transfer waits for storage or the database", error).pipe(
      Effect.as(HttpServerResponse.empty({ status: 503 }))
    )
  })
)

/** @internal */
export const mediaRoutes = HttpRouter.add("*", "/transfers/:token", transfer)
