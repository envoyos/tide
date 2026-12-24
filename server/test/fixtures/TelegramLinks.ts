import type { UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import { Context, Effect, Layer } from "effect"
import * as Chat from "effect/chat/Chat"
import * as ChatThread from "effect/chat/ChatThread"
import { Messenger } from "../../src/modules/telegram/Messenger.ts"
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
      // Core names a chat by its link; a chat test's event names it by the thread that stands for it.
      ofChat: (id) =>
        Effect.suspend(() => lookup([...directory.values()].find((item) => item.id === id || item.chatId === id))),
      view: (user) =>
        Effect.sync(() =>
          [...directory.values()].some((pair) => pair.userId === user)
            ? { linkedAt: 0 }
            : null
        )
    }))
  }))

  /** Tide's sends on the chat test. A job addresses a chat by its link, so a link stands for its chat's thread. */
  static readonly messenger = Layer.effect(
    Messenger,
    Effect.gen(function*() {
      const chat = yield* Chat.Chat
      const directory = yield* BotDirectory
      const chatOf = (thread: ChatThread.ChatThread) => {
        const pair = [...directory.values()].find((item) => item.id === thread.id)
        return pair === undefined ? thread : ChatThread.make(thread.platform, pair.chatId)
      }
      return Messenger.of({
        post: (thread, content) => chat.post(chatOf(thread), content),
        edit: (thread, messageId, content) => chat.edit(chatOf(thread), messageId, content)
      })
    })
  )
}
