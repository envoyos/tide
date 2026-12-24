import { type Conflict, NotFound, type Unavailable } from "@envoyos/tide-domain/Errors"
import { UserId } from "@envoyos/tide-domain/Ids"
import { type Clock, DEFAULT_CLOCK } from "@envoyos/tide-domain/time/Clock"
import { type Preference, Preferences } from "@envoyos/tide-domain/users/Preferences"
import { User } from "@envoyos/tide-domain/users/User"
import { eq, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { fromUUID } from "typeid-js"

import { AppConfig } from "../../config/AppConfig.ts"
import { Database } from "../../platform/db/Database.ts"
import { type DatabaseError, mapDatabaseErrors } from "../../platform/db/DatabaseError.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import { uploadFailure } from "../../platform/storage/StorageError.ts"
import { sampleAccount } from "./SampleAccount.ts"
import { users } from "./tables.ts"

const fits = Schema.is(Preferences)
const decodePreferences = Schema.decodeUnknownEffect(Preferences)

const toUser = (row: typeof users.$inferSelect) => new User({ id: row.id, name: row.name, createdAt: row.createdAt })

/**
 * The people who use tide: the root every user-owned row hangs off.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Users extends Context.Service<Users, {
  /** The owner's preferences; a stored value that no longer fits its key's type is left out, so the reader's default applies. */
  readonly preferences: (id: UserId) => Effect.Effect<Preferences>
  readonly setPreference: (id: UserId, preference: Preference) => Effect.Effect<void>
  /** The clock the owner reads times on, 24-hour until they pick: what server text (Telegram, Ask) writes times on. */
  readonly clock: (id: UserId) => Effect.Effect<Clock>
  /** The owner's user, made on first sight. Fails with `DatabaseError` when the database can't answer. */
  readonly ensure: (owner: string) => Effect.Effect<User, DatabaseError>
  readonly get: (id: UserId) => Effect.Effect<User, NotFound>
  readonly photo: (id: UserId) => Effect.Effect<Uint8Array | null>
  readonly setPhoto: (id: UserId, image: Uint8Array | null) => Effect.Effect<void, Conflict | Unavailable>
  readonly rename: (id: UserId, name: string) => Effect.Effect<User, NotFound>
}>()("@envoyos/tide-server/Users") {
  static readonly layer = Layer.effect(
    Users,
    Effect.gen(function*() {
      const db = yield* Database
      const config = yield* AppConfig
      const storage = yield* ObjectStorage
      const notFound = (id: UserId) => new NotFound({ resource: "user", id })

      const find = (id: UserId) =>
        db.select().from(users).where(eq(users.id, id)).pipe(Effect.map(([row]) => row && toUser(row)))

      const get = Effect.fn("Users.get")(function*(id: UserId) {
        const user = yield* find(id).pipe(Effect.orDie)
        if (user === undefined) return yield* notFound(id)
        return user
      })

      const rename = Effect.fn("Users.rename")(function*(id: UserId, name: string) {
        const [row] = yield* db.update(users).set({ name }).where(eq(users.id, id)).returning()
          .pipe(Effect.orDie)
        if (row === undefined) return yield* notFound(id)
        return toUser(row)
      })

      const ensure = Effect.fn("Users.ensure")(function*(owner: string) {
        const id = UserId.make(fromUUID(owner, "user"))
        const existing = yield* find(id)
        if (existing !== undefined) return existing

        const now = yield* DateTime.now
        const created = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const [row] = yield* tx.insert(users).values({
            id,
            name: "Owner",
            createdAt: now
          }).onConflictDoNothing().returning()

          // Concurrent requests can both miss the initial read. Only the winner can seed the account.
          if (row && config.seedLocalAccount && config.limits.accountsPerUser > 0) {
            yield* sampleAccount(tx, id, now)
          }
          return row
        }))

        if (created !== undefined) return toUser(created)
        // Another request made it first.
        const made = yield* find(id)
        if (made === undefined) return yield* Effect.die(notFound(id))
        return made
      }, mapDatabaseErrors)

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
          .where(eq(users.id, id))

        const stored = Object.entries(row?.values ?? {}).filter(([key, value]) => fits({ [key]: value }))
        return yield* decodePreferences(Object.fromEntries(stored))
      }, Effect.orDie)

      const setPreference = Effect.fn("Users.setPreference")(function*(id: UserId, { key, value }: Preference) {
        yield* db.update(users).set({
          preferences: sql`${users.preferences} || ${JSON.stringify({ [key]: value })}::jsonb`
        }).where(eq(users.id, id))
      }, Effect.orDie)

      const clock = (id: UserId) => preferences(id).pipe(Effect.map((values) => values.clock ?? DEFAULT_CLOCK))

      return Users.of({ ensure, get, rename, photo, setPhoto, preferences, setPreference, clock })
    })
  )
}
