/**
 * Signed Tide links and the bytes reserved by outstanding upload tickets.
 * @stability unstable
 * @since 0.0.1
 */
import { and, eq, gt, lte, ne, sql, sum } from "drizzle-orm"
import { Clock, Effect } from "effect"
import { createHash, randomBytes } from "node:crypto"

import { AppConfig } from "../../config/AppConfig.ts"
import { Database, type Executor } from "../db/Database.ts"
import { StorageError } from "./StorageError.ts"
import { transfers } from "./tables.ts"

/** @internal */
export const stagedBytes = Effect.fnUntraced(function*(db: Executor, except?: string) {
  const [staged] = yield* db.select({ bytes: sum(transfers.bytes) }).from(transfers).where(and(
    eq(transfers.upload, 1),
    except ? ne(transfers.key, except) : undefined,
    gt(transfers.expires, yield* Clock.currentTimeMillis)
  ))
  return Number(staged?.bytes ?? 0)
})

/** @internal */
export const ticket = Effect.fn("Tide.ticket")(
  function*(key: string, seconds: number, upload?: { contentType: string; bytes: number; available: number }) {
    const db = yield* Database
    const { publicOrigin } = yield* AppConfig
    const token = randomBytes(32).toString("base64url")
    const digest = createHash("sha256").update(token).digest("hex")
    return yield* db.transaction((tx) => Effect.gen(function*() {
      if (upload) {
        // Concurrent links share one installation quota. The host reserves the final bytes at publication.
        yield* tx.execute(sql`select pg_advisory_xact_lock(hashtext('tide_upload_quota'))`)
        if ((yield* stagedBytes(tx, key)) + upload.bytes > upload.available) {
          return yield* new StorageError({ operation: "quota", cause: "capacity" })
        }
        yield* tx.delete(transfers).where(and(eq(transfers.key, key), eq(transfers.upload, 1)))
      }
      const now = yield* Clock.currentTimeMillis
      yield* tx.delete(transfers).where(lte(transfers.expires, now))
      yield* tx.insert(transfers).values({
        digest,
        key,
        contentType: upload?.contentType ?? "",
        bytes: upload?.bytes ?? 0,
        upload: upload ? 1 : 0,
        expires: now + seconds * 1000
      })
      return publicOrigin + "/transfers/" + token
    }))
  }
)
