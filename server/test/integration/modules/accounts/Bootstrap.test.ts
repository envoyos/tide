import { assert, layer } from "@effect/vitest"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { bootstrapSchema } from "@envoyos/sdk/Session"
import { ContractVersion } from "@envoyos/tide-domain/ContractVersion"
import { Launch } from "@envoyos/tide-domain/Launch"
import { Context, Effect, Schema } from "effect"
import { HttpRouter } from "effect/http"
import { randomUUID } from "node:crypto"

import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { bootstrapRoute } from "../../../../src/modules/auth/Bootstrap.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Users } from "../../../../src/modules/users/Users.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

layer(TestFeatures)("Workspace bootstrap", (it) => {
  it.effect("restores only active accounts owned by this session and keeps the reply private", () =>
    Effect.gen(function*() {
      const users = yield* Users
      const accounts = yield* Accounts
      const actor = { kind: "owner" as const, id: PrincipalId.make(randomUUID()), fresh: true }
      const user = yield* users.ensure(actor.id)
      const mine = yield* accounts.create(user.id, accountInput("sample_one"))
      const other = yield* accounts.create((yield* users.ensure(randomUUID())).id, accountInput("sample_two"))
      yield* users.setPreference(user.id, { key: "accounts.selected", value: [mine.id, other.id] })
      const session = {
        actor,
        installation: InstallationId.make(randomUUID()),
        revision: 2,
        name: "Tide",
        csrf: randomUUID()
      }
      const services = Context.make(Users, users).pipe(
        Context.add(Accounts, accounts),
        Context.add(UserSettings, yield* UserSettings)
      )
      const route = bootstrapRoute(Effect.succeed(session))
      const { handler, dispose } = HttpRouter.toWebHandler(route, { disableLogger: true })
      yield* Effect.addFinalizer(() => Effect.promise(dispose))
      const request = (contract: number, headers: Record<string, string> = {}) =>
        Effect.promise(() =>
          handler(new Request("https://tide.example.org/auth/bootstrap?contract=" + contract, { headers }), services)
        )
      const response = yield* request(ContractVersion)
      assert.strictEqual(response.status, 200)
      assert.strictEqual(response.headers.get("cache-control"), "private, no-store")
      const body = yield* Schema.decodeUnknownEffect(bootstrapSchema(Schema.Json))(
        yield* Effect.promise(() => response.json())
      )
      const summary = yield* Schema.decodeUnknownEffect(Launch)(body.summary)
      assert.deepStrictEqual(summary.accounts?.map((account) => account.id), [mine.id])
      assert.deepStrictEqual(summary.selected, [mine.id])
      assert.strictEqual(summary.current.user.id, user.id)
      assert.strictEqual(summary.settings?.timeZone, "UTC")
      assert.strictEqual((yield* request(ContractVersion, { authorization: "Bearer device" })).status, 403)
      const stale = yield* request(ContractVersion + 1)
      assert.strictEqual(stale.status, 409)
      assert.strictEqual(stale.headers.get("cache-control"), "private, no-store")
    }))
})
