/**
 * The issuer owns chat membership. Tide retains only the reference needed to resume a conversation.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { Link } from "@envoyos/sdk/Telegram"
import { TelegramLink } from "@envoyos/tide-domain/api/TelegramApi"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { fromUUID } from "typeid-js"

import { Database } from "../../platform/db/Database.ts"
import { telegramActions, telegramThreads } from "./tables.ts"

interface Address {
  readonly id: string
  readonly userId: UserId
  readonly chatId: string
  readonly telegramUserId: string
  readonly conversationId: string | null
  readonly linkedAt: number
}

/**
 * An owner has at most one current link. Never resume a conversation after re-pairing.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class TelegramLinks extends Context.Service<TelegramLinks, {
  readonly ofUser: (userId: UserId) => Effect.Effect<Address | undefined>
  readonly ofChat: (reference: string) => Effect.Effect<Address | undefined>
  readonly view: (userId: UserId) => Effect.Effect<TelegramLink | null, Unavailable>
  readonly unlinkChat: (reference: string) => Effect.Effect<void>
}>()("@envoyos/tide-server/TelegramLinks") {
  static readonly layer = Layer.effect(
    TelegramLinks,
    Effect.gen(function*() {
      const db = yield* Database

      const current = Effect.gen(function*() {
        const installed = yield* Effect.serviceOption(InstalledSession)
        if (Option.isNone(installed) || installed.value.actor.kind !== "owner") return

        const userId = UserId.make(fromUUID(installed.value.actor.id, "user"))
        const key = userId as `user_${string}`
        const status = yield* installed.value.invoke("telegram.commands", "link", null).pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Link)),
          Effect.catch((error) =>
            error instanceof AccessDenied
              ? Effect.succeed(null)
              : Effect.fail(new Unavailable({ dependency: "telegram", retryAfterSeconds: 30 }))
          )
        )

        return yield* db.transaction((tx) => Effect.gen(function*() {
          const [thread] = yield* tx.select().from(telegramThreads).where(eq(telegramThreads.userId, key)).for("update")
          if (thread && thread.link !== status?.link) {
            yield* tx.delete(telegramThreads).where(eq(telegramThreads.userId, key))
            yield* tx.delete(telegramActions).where(eq(telegramActions.userId, key))
          }
          if (!status) return

          const id = status.link
          return {
            userId,
            id,
            chatId: id,
            telegramUserId: id,
            linkedAt: status.linkedAt,
            conversationId: thread?.link === id ? thread.conversationId : null
          }
        })).pipe(Effect.orDie)
      })

      const available = current.pipe(
        Effect.catch((error) =>
          Effect.as(Effect.logWarning("Telegram link lookup failed", error.dependency), undefined)
        )
      )

      return TelegramLinks.of({
        ofUser: (id) => available.pipe(Effect.map((link) => link?.userId === id ? link : undefined)),
        ofChat: (id) => available.pipe(Effect.map((link) => link?.id === id ? link : undefined)),
        view: (id) => current.pipe(Effect.map((link) =>
          link?.userId === id
            ? new TelegramLink({ name: null, linkedAt: DateTime.makeUnsafe(link.linkedAt) })
            : null
        )),
        unlinkChat: (id) =>
          db.delete(telegramThreads).where(eq(telegramThreads.link, id)).pipe(Effect.orDie, Effect.asVoid)
      })
    })
  )
}
