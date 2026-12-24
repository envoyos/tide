// A user with a Telegram chat linked, for tests of what tide sends and how the bot answers.
import { InstalledSession } from "@envoyos/runtime/Installed"
import { InstallationId, PrincipalId, RunId } from "@envoyos/sdk/Identifiers"
import type { UserId } from "@envoyos/tide-domain/Ids"
import * as ChatInteraction from "effect/chat/ChatInteraction"
import * as ChatTest from "effect/chat/ChatTest"
import type * as ChatThread from "effect/chat/ChatThread"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { fromString, toUUID } from "typeid-js"

import { Accounts } from "../../src/modules/accounts/Accounts.ts"
import { Reminders } from "../../src/modules/reminders/Reminders.ts"
import { UserSettings } from "../../src/modules/settings/UserSettings.ts"
import { Suggestions } from "../../src/modules/suggestions/Suggestions.ts"
import { runCommand } from "../../src/modules/telegram/Bot.ts"
import { CoreFiles } from "../utils/TestStores.ts"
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

/**
 * The job Core runs when the linked user writes in `thread`: `/<command> <text>`, or a plain message as `ask` with its
 * text and maybe a photo, which the job fetches from Core.
 */
export const sendInChat = Effect.fnUntraced(function*(
  userId: UserId,
  thread: ChatThread.ChatThread,
  input: { readonly command: string; readonly text: string },
  photo?: Uint8Array
) {
  const link = (yield* BotDirectory).get(thread.id)!.id
  const owner = PrincipalId.make(toUUID(fromString(userId, "user")))
  const job = runCommand({
    id: RunId.make(crypto.randomUUID()),
    generation: 1,
    installation: InstallationId.make(crypto.randomUUID()),
    owner,
    job: "telegram.command",
    version: 1,
    input,
    telegram: photo === undefined ? { link } : { link, photo: true },
    traceId: null,
    parentSpanId: null,
    deadline: 60000
  })
  if (photo === undefined) return yield* job
  const files = (yield* CoreFiles).session(owner)
  return yield* job.pipe(Effect.provideService(InstalledSession, {
    actor: { id: owner, kind: "owner", fresh: false },
    installation: InstallationId.make(crypto.randomUUID()),
    revision: 1,
    name: "Tide",
    csrf: "test",
    // The job saves the photo through its own session, as in production.
    invoke: (operation, resource, payload) =>
      resource === "files"
        ? files.invoke(operation, resource, payload)
        : operation === "telegram.commands" && resource === "photo"
        ? Effect.succeed(Buffer.from(photo).toString("base64"))
        : Effect.die(new Error(`sendInChat: unexpected ${operation} ${resource}`)),
    check: () => Effect.die(new Error("sendInChat: unexpected check"))
  }))
})
