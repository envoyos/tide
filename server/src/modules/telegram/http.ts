/**
 * The owner pairs and unlinks the shared bot in Console.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApi } from "@envoyos/tide-domain/Api"
import { Conflict } from "@envoyos/tide-domain/Errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"

import { requireSession } from "../auth/Authentication.ts"
import { Notifications } from "../notifications/Notifications.ts"
import { TelegramLinks } from "./TelegramLinks.ts"

/** @internal */
export const TelegramHandlers = HttpApiBuilder.group(
  TideApi,
  "telegram",
  Effect.fn(function*(handlers) {
    const links = yield* TelegramLinks
    const notifications = yield* Notifications

    return handlers.handleAll({
      link: Effect.fn(function*() {
        const { user } = yield* requireSession
        return yield* links.view(user.id)
      }),
      test: Effect.fn(function*() {
        const { user } = yield* requireSession
        const outcome = yield* notifications.send(user.id, {
          kind: "test",
          key: "test:" + randomUUID(),
          accountId: null,
          markdown: "This is a test from Tide."
        })

        if (outcome._tag === "NotLinked") return yield* new Conflict({ reason: "telegramNotLinked" })
      })
    })
  })
)
