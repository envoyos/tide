import { Effect } from "effect"
import { Users } from "../../src/modules/users/Users.ts"

export const testClient = { from: "Chrome on Mac" }

export const ownerFixture = Effect.gen(function*() {
  const user = yield* (yield* Users).ensure(crypto.randomUUID())
  return { user }
})
