// Idempotent writes: a mutating request carrying an `Idempotency-Key` header is answered once. Its reply is kept in
// Postgres for 24 hours with a hash of the request, so a retry (a lost response, an upload sent again) gets the same
// reply and the work isn't done twice. The same key with another body is refused (422), and one whose first request is
// still running is refused (409) and retried by the client. A first request that died without a reply (the process
// stopped) holds its key for `IDEMPOTENCY_LEASE`, then a retry runs it again. A 429 or 503 is not kept, so a retry runs again. Keys are
// the caller's own (their live device token or session). Streaming replies and credential exchanges are never stored.
// The rate limit runs outside this middleware, so its 429 never claims a key.
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { and, eq, isNull, lt, or } from "drizzle-orm"
import * as ByteSize from "effect/ByteSize"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"
import { createHash } from "node:crypto"

import { Database } from "../db/Database.ts"
import { type DatabaseError, mapDatabaseErrors } from "../db/DatabaseError.ts"
import { measuredCron } from "../engine/Measured.ts"
import { bodyLimitOf, tooLarge } from "./BodyLimit.ts"
import { Callers } from "./Caller.ts"
import { idempotencyKeys } from "./tables.ts"

/**
 * How long a reply is kept: a day.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const IDEMPOTENCY_TTL = Duration.hours(24)

/**
 * How long a first request without a reply holds its key: longer than any write runs, so a retry never runs beside it.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const IDEMPOTENCY_LEASE = Duration.minutes(10)

/**
 * A reply kept for a key.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface KeptReply {
  readonly status: number
  readonly contentType: string
  readonly body: Uint8Array
}

/**
 * What a claim on a key found: it's ours to run, the first request still runs, or its reply.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Claim =
  | { readonly _tag: "Claimed" }
  | { readonly _tag: "Running" }
  | { readonly _tag: "Mismatch" }
  | { readonly _tag: "Replay"; readonly reply: KeptReply }

/**
 * Keys and their replies, in Postgres.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Idempotency extends Context.Service<Idempotency, {
  /** Claims `key` for `caller`'s request hashing to `hash`, unless a live claim holds it. */
  readonly claim: (caller: string, key: string, hash: string) => Effect.Effect<Claim, DatabaseError>
  /** Keeps the reply of a claimed key. */
  readonly keep: (caller: string, key: string, reply: KeptReply) => Effect.Effect<void, DatabaseError>
  /** Lets a claimed key go, when its request failed or streamed: a retry runs it again. */
  readonly release: (caller: string, key: string) => Effect.Effect<void, DatabaseError>
  /** Deletes the keys older than a day. */
  readonly sweep: Effect.Effect<void, DatabaseError>
}>()("@envoyos/tide-server/Idempotency") {
  static readonly layer = Layer.effect(
    Idempotency,
    Effect.gen(function*() {
      const db = yield* Database
      const at = (caller: string, key: string) => and(eq(idempotencyKeys.caller, caller), eq(idempotencyKeys.key, key))
      const cutoff = Effect.map(DateTime.now, DateTime.subtractDuration(IDEMPOTENCY_TTL))

      const claim = Effect.fn("Idempotency.claim")(function*(caller: string, key: string, hash: string) {
        const now = yield* DateTime.now
        // A key past its day, or one whose first request died before its reply, is claimed again, as if new.
        const claimed = yield* db.insert(idempotencyKeys).values({ caller, key, hash, createdAt: now })
          .onConflictDoUpdate({
            target: [idempotencyKeys.caller, idempotencyKeys.key],
            set: { hash, status: null, contentType: null, body: null, createdAt: now },
            setWhere: or(
              lt(idempotencyKeys.createdAt, yield* cutoff),
              and(
                isNull(idempotencyKeys.status),
                lt(idempotencyKeys.createdAt, DateTime.subtractDuration(now, IDEMPOTENCY_LEASE))
              )
            )!
          })
          .returning({ caller: idempotencyKeys.caller })
        if (claimed.length > 0) return { _tag: "Claimed" } as const

        const [kept] = yield* db.select().from(idempotencyKeys).where(at(caller, key))
        // Released between the two statements: the caller retries.
        if (kept === undefined) return { _tag: "Running" } as const
        if (kept.hash !== hash) return { _tag: "Mismatch" } as const
        if (kept.status === null) return { _tag: "Running" } as const
        return {
          _tag: "Replay",
          reply: {
            status: kept.status,
            contentType: kept.contentType ?? "application/octet-stream",
            body: Buffer.from(kept.body ?? "", "base64")
          }
        } as const
      }, mapDatabaseErrors)

      const keep = Effect.fn("Idempotency.keep")(function*(caller: string, key: string, reply: KeptReply) {
        yield* db.update(idempotencyKeys).set({
          status: reply.status,
          contentType: reply.contentType,
          body: Buffer.from(reply.body).toString("base64")
        }).where(at(caller, key))
      }, mapDatabaseErrors)

      const release = Effect.fn("Idempotency.release")(function*(caller: string, key: string) {
        yield* db.delete(idempotencyKeys).where(at(caller, key))
      }, mapDatabaseErrors)

      const sweep = Effect.gen(function*() {
        yield* db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, yield* cutoff))
      }).pipe(mapDatabaseErrors, Effect.withSpan("Idempotency.sweep"))

      return Idempotency.of({ claim, keep, release, sweep })
    })
  )
}

/**
 * Keys past their day, deleted hourly.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const IdempotencySweep = measuredCron({
  name: "http.idempotency",
  cron: "15 * * * *",
  // Keys belong to callers (a session's or device token's hash, or an address), not to a user: every expired one goes.
  execute: () => Idempotency.use((idempotency) => idempotency.sweep),
  skipIfOlderThan: Duration.hours(1)
})

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"])

// Routes whose replies hold a secret: a device token, a pairing code, a chat's link, a draft review's share link.
const SECRETS = ["/tide/devices", "/tide/telegram", "/tide/reviews"]

// Refusals that ask the client to come back later (`RateLimited`, `Unavailable`). Keeping them would answer every retry
// with the same refusal for a day.
const RETRY_LATER = new Set([429, 503])

const refusal = (status: 409 | 422, message: string) =>
  HttpServerResponse.jsonUnsafe({ _tag: "IdempotencyConflict", message }, { status })

const unavailable = HttpServerResponse.jsonUnsafe(
  Schema.encodeSync(Unavailable)(new Unavailable({ dependency: "database", retryAfterSeconds: null })),
  { status: 503 }
)

// The request already ran: its reply goes out even when the key can't be kept or let go. The key then holds until
// `IDEMPOTENCY_LEASE`, as for a request that died before its reply.
const unkept = (error: DatabaseError) => Effect.logWarning("An idempotency key wasn't kept or released", error)

/**
 * Replays authenticated writes with the same request bytes and key.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const IdempotencyMiddleware = HttpRouter.middleware(
  Effect.gen(function*() {
    const callers = yield* Callers
    const idempotency = yield* Idempotency

    return (httpEffect) =>
      Effect.gen(function*() {
        const request = yield* HttpServerRequest.HttpServerRequest
        const key = request.headers["idempotency-key"]
        if (!MUTATING.has(request.method) || key === undefined || key === "") return yield* httpEffect

        const path = new URL(request.url, "http://local").pathname
        // A token or a share link must only leave this process once, including when a client supplies a replay key.
        if (SECRETS.some((prefix) => path.startsWith(prefix))) return yield* httpEffect

        const verified = yield* callers.verified(request)
        const caller = verified.device ?? verified.session
        if (caller === null) return yield* httpEffect
        const limit = bodyLimitOf(path)
        const read = yield* request.arrayBuffer.pipe(
          Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(limit)),
          Effect.result
        )
        if (read._tag === "Failure") {
          const { reason } = read.failure
          const oversized = reason._tag === "RequestParseError" && reason.reason === "BodyTooLarge"
          return oversized ? tooLarge : HttpServerResponse.empty({ status: 400 })
        }
        const hash = createHash("sha256")
          .update(`${request.method} ${request.url}\n`)
          .update(new Uint8Array(read.success))
          .digest("hex")

        const claimed = yield* Effect.result(idempotency.claim(caller, key, hash))
        if (claimed._tag === "Failure") {
          yield* Effect.logWarning("Idempotency keys unavailable: a write was refused", claimed.failure)
          return unavailable
        }
        const claim = claimed.success
        switch (claim._tag) {
          case "Mismatch":
            return refusal(422, "This Idempotency-Key was used for another request.")
          case "Running":
            return refusal(409, "The first request with this Idempotency-Key is still running.")
          case "Replay":
            return HttpServerResponse.uint8Array(claim.reply.body, {
              status: claim.reply.status,
              contentType: claim.reply.contentType,
              headers: { "idempotent-replayed": "true" }
            })
          case "Claimed":
            break
        }

        const response = yield* httpEffect.pipe(
          Effect.onError(() => idempotency.release(caller, key).pipe(Effect.catch(unkept)))
        )
        const reply = response.body._tag === "Uint8Array"
          ? { contentType: response.body.contentType, body: response.body.body }
          : response.body._tag === "Empty"
          ? { contentType: "application/octet-stream", body: new Uint8Array() }
          : undefined
        yield* (reply === undefined || RETRY_LATER.has(response.status)
          ? idempotency.release(caller, key)
          : idempotency.keep(caller, key, { status: response.status, ...reply })).pipe(Effect.catch(unkept))
        return response
      })
  })
).layer
