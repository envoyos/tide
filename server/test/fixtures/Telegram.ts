import { Stream } from "effect"
import { Chat, ChatHandler } from "effect/chat"
import { askMessage, NOT_LINKED } from "../../src/modules/telegram/Chat.ts"
import { TelegramLinks } from "../../src/modules/telegram/TelegramLinks.ts"
// A user with a Telegram chat linked, for tests of what tide sends and how the bot answers.
import type { UserId } from "@envoyos/tide-domain/Ids"
import * as ChatInteraction from "effect/chat/ChatInteraction"
import * as ChatTest from "effect/chat/ChatTest"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Accounts } from "../../src/modules/accounts/Accounts.ts"
import { Reminders } from "../../src/modules/reminders/Reminders.ts"
import { UserSettings } from "../../src/modules/settings/UserSettings.ts"
import { Suggestions } from "../../src/modules/suggestions/Suggestions.ts"
import { accountInput } from "./Accounts.ts"
import { BotDirectory } from "./TelegramLinks.ts"
import { ownerFixture } from "./Users.ts"

export const directThread = Effect.flatMap(ChatTest.ChatTest, (chat) => chat.makeThread("direct"))

/** The Telegram account that links the chat in `linkedUser`. */
export const LINKER = "42"

/** A new user, and a new direct chat linked to them by `telegramUserId`. */
export const withLinkedChat = Effect.fnUntraced(function*(telegramUserId: string = LINKER) {
  const directory = yield* BotDirectory
  const { user } = yield* ownerFixture
  const thread = yield* directThread
  directory.set(thread.id, { id: crypto.randomUUID(), userId: user.id, chatId: thread.id, telegramUserId })
  return { user, thread }
})

/**
 * A user with a linked chat and no quiet hours. The test clock starts at midnight UTC, inside the default quiet
 * hours, which tests that are not about them would otherwise run into.
 */
export const linkedUser = Effect.gen(function*() {
  const linked = yield* withLinkedChat()
  yield* (yield* UserSettings).update(linked.user.id, { quietHours: null })
  return linked
})

/** The user's account `@sample123` with a post of `text` scheduled for `at`, and the reminder that makes. */
export const scheduledPost = Effect.fnUntraced(function*(userId: UserId, text: string, at: DateTime.Utc) {
  const lifecycle = yield* Suggestions
  const origin = { kind: "owner" } as const
  const account = yield* (yield* Accounts).create(userId, accountInput("sample123"))
  const { suggestion } = yield* lifecycle.create(
    userId,
    origin,
    { account: account.id, kind: "post", draft: { kind: "post", text } },
    { dryRun: false }
  )
  yield* lifecycle.keep(userId, origin, suggestion.id)
  yield* lifecycle.schedule(userId, origin, suggestion.id, at)
  const [reminder] = yield* (yield* Reminders).ofSuggestion(userId, suggestion.id)
  return { account, suggestion, reminder: reminder! }
})

/** What the bot answers a command with: a public reply in the chat. */
export const botSays = (markdown: string) => ChatInteraction.respond({ markdown, visibility: "public" })

export const ChatHandlerLive = ChatHandler.layer(Effect.fnUntraced(function*(event) {
  if (event._tag !== "MessageCreated" || event.message.author.isBot) return
  const { message, thread } = event
  const chat = yield* Chat.Chat
  const links = yield* TelegramLinks
  const link = yield* links.ofChat(thread.id)
  const say = (markdown: string) =>
    chat.post(thread, { markdown }).pipe(
      Effect.catch((error) => Effect.logWarning("A Telegram reply couldn't be sent", error))
    )
  if (link === undefined || link.telegramUserId !== message.author.id) {
    yield* say(NOT_LINKED)
    return
  }
  const [file] = message.attachments
  const photo = file
    ? chat.download(thread, file, { maxBytes: 5_000_000 }).pipe(
      Stream.runCollect,
      Effect.map((chunks) => Buffer.concat(chunks))
    )
    : undefined
  yield* askMessage(thread, link.userId, message.text, photo).pipe(Effect.orDie)
}))
