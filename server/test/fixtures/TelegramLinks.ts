import { TelegramLink } from "@envoyos/tide-domain/api/TelegramApi"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import { Context, DateTime, Effect, Layer } from "effect"
import { telegramThreads } from "../../src/modules/telegram/tables.ts"
import { TelegramLinks } from "../../src/modules/telegram/TelegramLinks.ts"
import { Database } from "../../src/platform/db/Database.ts"

interface Paired {
  id: string
  userId: UserId
  chatId: string
  telegramUserId: string
}

export class BotDirectory extends Context.Service<BotDirectory, Map<string, Paired>>()("tide/test/BotDirectory") {
  static readonly layer = Layer.effectContext(Effect.gen(function*() {
    const db = yield* Database
    const directory = new Map<string, Paired>()
    const lookup = Effect.fnUntraced(function*(pair: Paired | undefined) {
      if (!pair) return
      const [thread] = yield* db.select().from(telegramThreads).where(eq(telegramThreads.link, pair.id)).pipe(
        Effect.orDie
      )
      return { ...pair, linkedAt: 0, conversationId: thread?.conversationId ?? null }
    })
    return Context.make(BotDirectory, directory).pipe(Context.add(TelegramLinks, {
      ofUser: (user) => Effect.suspend(() => lookup([...directory.values()].find((item) => item.userId === user))),
      ofChat: (id) => Effect.suspend(() => lookup(directory.get(id))),
      view: (user) =>
        Effect.sync(() =>
          [...directory.values()].some((pair) => pair.userId === user)
            ? new TelegramLink({ name: null, linkedAt: DateTime.makeUnsafe(0) })
            : null
        ),
      unlinkChat: (id) =>
        Effect.sync(() => {
          directory.delete(id)
        })
    }))
  }))
}
