import type { IssuerUnavailable, Refusal } from "@envoyos/runtime/Installed"
import type { AccessDenied } from "@envoyos/sdk/Access"
import type { BrowserSession } from "@envoyos/sdk/Installation"
import { bootstrapSchema } from "@envoyos/sdk/Session"
import { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import { SESSION_SCOPES } from "@envoyos/tide-domain/Auth"
import { ContractVersion } from "@envoyos/tide-domain/ContractVersion"
import { Launch } from "@envoyos/tide-domain/Launch"
import { Effect, Schema } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"

import { Accounts } from "../accounts/Accounts.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { Users } from "../users/Users.ts"

const envelope = bootstrapSchema(Schema.Json)
const encode = Schema.encodeSync(Launch)
const fits = (value: Schema.Json) => new TextEncoder().encode(JSON.stringify(value)).length <= 8192
const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" }
const failure = (status: number) => HttpServerResponse.empty({ status, headers })

/**
 * Browser only. The installed runtime checks the host and cookie and rejects bearer credentials.
 * @category layers
 * @stability unstable
 * @since 0.1.0
 */
export const bootstrapRoute = (
  owner: Effect.Effect<
    typeof BrowserSession.Type,
    AccessDenied | IssuerUnavailable | Refusal,
    HttpServerRequest.HttpServerRequest
  >
) =>
  HttpRouter.add(
    "GET",
    "/auth/bootstrap",
    Effect.gen(function*() {
      const request = yield* HttpServerRequest.HttpServerRequest
      if (new URL(request.url, "https://localhost").searchParams.get("contract") !== String(ContractVersion)) {
        return failure(409)
      }
      if (request.headers.authorization) return failure(403)
      const session = yield* owner
      if (session.actor.kind !== "owner") return failure(403)
      const users = yield* Users
      const user = yield* users.ensure(session.actor.id)
      const accounts = yield* (yield* Accounts).list(user.id)
      const values = yield* users.preferences(user.id)
      const selected = accounts.filter(({ id }) =>
        Array.isArray(values["accounts.selected"]) && values["accounts.selected"].includes(id)
      ).map(({ id }) => id)
      const settings = yield* (yield* UserSettings).get(user.id)
      const identity = {
        name: session.name,
        ...(session.icon ? { icon: session.icon } : {}),
        current: new SignedIn({ user, scopes: SESSION_SCOPES, via: "session" })
      }
      // Large installations can raise the account quota. Never truncate a list and present it as complete.
      let summary = encode({ ...identity, accounts, selected, settings })
      if (!fits(summary)) summary = encode({ ...identity, accounts, selected })
      if (!fits(summary)) summary = encode({ ...identity, selected: [], settings })
      if (!fits(summary)) summary = encode({ ...identity, selected: [] })
      const body = {
        version: 1 as const,
        actor: session.actor,
        installation: session.installation,
        csrf: session.csrf,
        revision: String(session.revision),
        grants: SESSION_SCOPES,
        display: { revision: 0, values },
        summary
      }
      return HttpServerResponse.jsonUnsafe(yield* Schema.encodeEffect(envelope)(body), { headers })
    }).pipe(
      Effect.catch((error) => Effect.succeed(failure(error._tag === "AccessDenied" ? 401 : 503))),
      Effect.catchDefect((defect) => Effect.logError("Tide bootstrap failed", defect).pipe(Effect.as(failure(503))))
    )
  )
