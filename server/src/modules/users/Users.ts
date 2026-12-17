import { type Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import { UserId } from "@envoyos/tide-domain/Ids"
import { User } from "@envoyos/tide-domain/users/User"
import { eq, sql } from "drizzle-orm"
import type { Schema } from "effect"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { fromUUID } from "typeid-js"

import { AppConfig } from "../../config/AppConfig.ts"
import { Database } from "../../platform/db/Database.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import { uploadFailure } from "../../platform/storage/StorageError.ts"
import { sampleAccount } from "./SampleAccount.ts"
import { users } from "./tables.ts"

const toUser = (row: typeof users.$inferSelect) =>
  new User({ id: row.id as UserId, name: row.name, createdAt: row.createdAt })

/**
 * The people who use tide: the root every user-owned row hangs off.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Users extends Context.Service<Users, {
  readonly preferences: (id: UserId) => Effect.Effect<Record<string, Schema.Json>>
  readonly setPreference: (id: UserId, key: string, value: Schema.Json) => Effect.Effect<void>
  readonly ensure: (owner: string) => Effect.Effect<User>
  readonly get: (id: UserId) => Effect.Effect<User, NotFound>
  readonly photo: (id: UserId) => Effect.Effect<Uint8Array | null>
  readonly setPhoto: (id: UserId, image: Uint8Array | null) => Effect.Effect<void, Conflict>
  readonly rename: (id: UserId, name: string) => Effect.Effect<User, NotFound>
}>()("@envoyos/tide-server/Users") {
  static readonly layer = Layer.effect(
    Users,
    Effect.gen(function*() {
      const db = yield* Database
      const config = yield* AppConfig
      const storage = yield* ObjectStorage
      const notFound = (id: UserId) => new NotFound({ resource: "user", id })

      const get = Effect.fn("Users.get")(function*(id: UserId) {
        const [row] = yield* db.select().from(users).where(eq(users.id, id as `user_${string}`)).pipe(Effect.orDie)
        if (row === undefined) return yield* notFound(id)
        return toUser(row)
      })

      const rename = Effect.fn("Users.rename")(function*(id: UserId, name: string) {
        const [row] = yield* db.update(users).set({ name }).where(eq(users.id, id as `user_${string}`)).returning()
          .pipe(Effect.orDie)
        if (row === undefined) return yield* notFound(id)
        return toUser(row)
      })

      const ensure = Effect.fn("Users.ensure")(function*(owner: string) {
        const id = UserId.make(fromUUID(owner, "user"))
        const existing = yield* get(id).pipe(Effect.option)
        if (Option.isSome(existing)) return existing.value

        const now = yield* DateTime.now
        const created = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const [row] = yield* tx.insert(users).values({
            id: id as `user_${string}`,
            name: "Owner",
            createdAt: now
          }).onConflictDoNothing().returning()

          // Concurrent requests can both miss the initial read. Only the winner can seed the account.
          if (row && config.seedLocalAccount && config.limits.accountsPerUser > 0) {
            yield* sampleAccount(tx, id, now)
          }
          return row
        }))

        return created ? toUser(created) : yield* get(id)
      }, Effect.orDie)

      const photoKey = (id: UserId) => `users/${id}/profile/avatar.jpg`
      const photo = Effect.fn("Users.photo")(function*(id: UserId) {
        const stored = yield* storage.get(photoKey(id)).pipe(Effect.orDie)
        return Option.isSome(stored) ? stored.value.body : null
      })
      const setPhoto = Effect.fn("Users.setPhoto")(function*(id: UserId, image: Uint8Array | null) {
        const key = photoKey(id)
        yield* (image === null ? storage.delete(key) : storage.put(key, { body: image, contentType: "image/jpeg" }))
          .pipe(Effect.catch(uploadFailure))
      })

      const preferences = Effect.fn("Users.preferences")(function*(id: UserId) {
        const [row] = yield* db.select({ values: users.preferences }).from(users)
          .where(eq(users.id, id as `user_${string}`))

        return row?.values ?? {}
      }, Effect.orDie)

      const setPreference = Effect.fn("Users.setPreference")(function*(id: UserId, key: string, value: Schema.Json) {
        yield* db.update(users).set({
          preferences: sql`${users.preferences} || ${JSON.stringify({ [key]: value })}::jsonb`
        }).where(eq(users.id, id as `user_${string}`))
      }, Effect.orDie)

      return Users.of({ ensure, get, rename, photo, setPhoto, preferences, setPreference })
    })
  )
}
