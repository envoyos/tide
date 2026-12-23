/**
 * The issuer owns chat membership. Tide retains only the reference needed to resume a conversation.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { Link } from "@envoyos/sdk/Telegram"
import type { TelegramLink } from "@envoyos/tide-domain/api/TelegramApi"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { type ConversationId, UserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import { Context, Duration, Effect, Exit, Layer, Option, Schema } from "effect"
import { fromUUID } from "typeid-js"

import { Database } from "../../platform/db/Database.ts"
import { telegramActions, telegramThreads } from "./tables.ts"

const STATUS_TTL = Duration.seconds(30)

interface Address {
  readonly id: string
  readonly userId: UserId
  readonly chatId: string
  readonly telegramUserId: string
  readonly conversationId: ConversationId | null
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
}>()("@envoyos/tide-server/TelegramLinks") {
  static readonly layer = Layer.effect(
    TelegramLinks,
    Effect.gen(function*() {
      const db = yield* Database

      // Core's answer, kept a half minute for the request or worker lease that asked: a notification, a bot turn and a
      // button press each look the link up, and one lease may send many. A failure is never kept.
      const statuses = new WeakMap<InstalledSession["Service"], Effect.Effect<typeof Link.Type | null, Unavailable>>()
      const statusOf = Effect.fnUntraced(function*(session: InstalledSession["Service"]) {
        const known = statuses.get(session)
        if (known !== undefined) return yield* known
        const lookup = yield* session.invoke("telegram.commands", "link", null).pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Link)),
          Effect.catch((error) =>
            error instanceof AccessDenied
              ? Effect.succeed(null)
              : Effect.fail(new Unavailable({ dependency: "telegram", retryAfterSeconds: 30 }))
          ),
          Effect.cachedWithTTL((exit) => Exit.isSuccess(exit) ? STATUS_TTL : Duration.zero)
        )
        statuses.set(session, lookup)
        return yield* lookup
      })

      const current = Effect.gen(function*() {
        const installed = yield* Effect.serviceOption(InstalledSession)
        if (Option.isNone(installed) || installed.value.actor.kind !== "owner") return

        const userId = UserId.make(fromUUID(installed.value.actor.id, "user"))
        const status = yield* statusOf(installed.value)

        // Read without a lock: only a re-pairing writes, and its delete names the old link, so it runs once.
        const [thread] = yield* db.select().from(telegramThreads).where(eq(telegramThreads.userId, userId))
          .pipe(Effect.orDie)
        if (thread && thread.link !== status?.link) {
          yield* db.transaction((tx) =>
            Effect.gen(function*() {
              const gone = yield* tx.delete(telegramThreads).where(and(
                eq(telegramThreads.userId, userId),
                eq(telegramThreads.link, thread.link)
              )).returning({ link: telegramThreads.link })
              if (gone.length > 0) yield* tx.delete(telegramActions).where(eq(telegramActions.userId, userId))
            })
          ).pipe(Effect.orDie)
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
      })

      const available = current.pipe(
        Effect.catch((error) =>
          Effect.as(Effect.logWarning("Telegram link lookup failed", error.dependency), undefined)
        )
      )

      return TelegramLinks.of({
        ofUser: (id) => available.pipe(Effect.map((link) => link?.userId === id ? link : undefined)),
        ofChat: (id) => available.pipe(Effect.map((link) => link?.id === id ? link : undefined)),
        view: (id) => current.pipe(Effect.map((link) => link?.userId === id ? { linkedAt: link.linkedAt } : null))
      })
    })
  )
}
