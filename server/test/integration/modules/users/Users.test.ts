import { assert, layer } from "@effect/vitest"
import { eq } from "drizzle-orm"
import * as Effect from "effect/Effect"

import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { accounts } from "../../../../src/modules/accounts/tables.ts"
import { settings } from "../../../../src/modules/settings/tables.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { users } from "../../../../src/modules/users/tables.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

layer(TestFeatures)("Users", (it) => {
  it.effect("deleting a user deletes the rows they own in one statement, and no one else's", () =>
    Effect.gen(function*() {
      const db = yield* Database
      const { user } = yield* ownerFixture
      const { user: other } = yield* ownerFixture
      for (const owner of [user, other]) {
        yield* (yield* Accounts).create(owner.id, accountInput("sample123"))
        yield* (yield* UserSettings).update(owner.id, { quietHours: null })
      }

      yield* db.delete(users).where(eq(users.id, user.id))
      const owned = (id: typeof user.id) =>
        Effect.all([
          db.select().from(accounts).where(eq(accounts.userId, id)),
          db.select().from(settings).where(eq(settings.userId, id))
        ]).pipe(Effect.map((tables) => tables.map((rows) => rows.length)))

      assert.deepStrictEqual(yield* owned(user.id), [0, 0])
      assert.deepStrictEqual(yield* owned(other.id), [1, 1])
    }))
})
