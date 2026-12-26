/**
 * Accept only addressed, linked Telegram commands delivered by the installation worker.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { type Assignment, make } from "@envoyos/sdk/Jobs"
import { TelegramInput } from "@envoyos/sdk/Telegram"
import { Forbidden } from "@envoyos/tide-domain/Errors"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { PAUSE_HOW } from "@envoyos/tide-domain/notifications/Messages"
import { pauseFor } from "@envoyos/tide-domain/notifications/Notification"
import { ASK_WHAT } from "@envoyos/tide-domain/telegram/Messages"
import { and, eq } from "drizzle-orm"
import { Option, Schema } from "effect"
import * as ChatInteraction from "effect/chat/ChatInteraction"
import * as ChatThread from "effect/chat/ChatThread"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { notificationLog } from "../notifications/tables.ts"
import { Users } from "../users/Users.ts"
import { AskChat } from "./AskChat.ts"
import { BotButtons } from "./BotButtons.ts"
import { BotReplies } from "./BotReplies.ts"
import { askMessage, NOT_LINKED } from "./Chat.ts"
import { BotInteractions } from "./Interactions.ts"
import { Messenger } from "./Messenger.ts"
import { TelegramLinks } from "./TelegramLinks.ts"

/**
 * The bot's buttons and commands, routed by `ChatInteraction.Handler`. Built once: each click brings its own session.
 *
 * @stability experimental
 * @category operations
 * @since 0.0.1
 */
export const BotInteractionsLive = BotInteractions.toLayer(Effect.gen(function*() {
  const links = yield* TelegramLinks
  const replies = yield* BotReplies
  const ask = yield* AskChat
  const { press } = yield* BotButtons
  const respond = (markdown: string) => ChatInteraction.respond({ markdown, visibility: "public" })

  const userOf = Effect.fnUntraced(function*(thread: ChatThread.ChatThread, telegramUserId: string) {
    const link = yield* links.ofChat(thread.id)
    return link === undefined || link.telegramUserId !== telegramUserId ? null : link.userId
  })

  const linked = Effect.fnUntraced(function*(
    event: ChatInteraction.CommandInvoked,
    run: (userId: UserId) => ReturnType<typeof replies.home>
  ) {
    const userId = yield* userOf(event.thread, event.userId)
    if (userId === null) return respond(NOT_LINKED)
    return ChatInteraction.respond({ ...yield* run(userId), visibility: "public" })
  })

  return BotInteractions.of({
    wa: press,
    wk: press,
    ws: press,
    sb: press,
    rp: press,
    rl: press,
    rt: press,
    rs: press,
    my: press,
    mn: press,
    lu: press,
    ma: press,
    mr: press,
    au: press,
    ak: press,
    an: press,
    ba: press,
    br: press,
    tide: (event) => linked(event, replies.home),
    waiting: (event) => linked(event, replies.waiting),
    memory: (event) => linked(event, replies.memory),
    spend: (event) => linked(event, replies.spend),
    ask: (event) => linked(event, (userId) => Effect.as(ask.startOver(userId), { markdown: ASK_WHAT })),
    pause: (event) =>
      linked(event, (userId) => {
        const duration = pauseFor(event.text)
        return duration === null ? Effect.succeed({ markdown: PAUSE_HOW }) : replies.pause(userId, duration)
      })
  })
})).pipe(Layer.provide(BotButtons.layer), Layer.provideMerge(ChatInteraction.layer()))

/** @internal */
export const telegramJob = make({
  name: "telegram.command",
  version: 1,
  timeout: 300000,
  attempts: 1,
  concurrency: 1,
  capabilities: ["telegram.commands", "notifications.send"],
  optionalCapabilities: [
    "intelligence.use",
    "storage.objects.read",
    "storage.objects.write",
    "storage.objects.reserve",
    "storage.objects.publish",
    "storage.objects.delete"
  ],
  input: Schema.Struct({ command: Schema.String, text: Schema.String, interaction: Schema.optionalKey(Schema.String) }),
  output: Schema.Struct({ handled: Schema.Boolean })
})

/** @internal */
export const telegram = ["home", "ask", "waiting", "memory", "pause", "spend", "press", "open"].map(
  (command) => ({ command, job: telegramJob.name })
)

/**
 * Recheck the link before any product action. Opaque callbacks can only refer to this owner's actions.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const runCommand = Effect.fn("Tide.Telegram.dispatch")(function*(assignment: typeof Assignment.Type) {
  const { command, text, interaction } = yield* Schema.decodeUnknownEffect(TelegramInput)(assignment.input)
  const identity = assignment.telegram

  if (!identity || assignment.job !== telegramJob.name || !telegram.some((item) => item.command === command)) {
    return yield* new Forbidden({ reason: "missingScope" })
  }

  const user = yield* (yield* Users).ensure(assignment.owner).pipe(Effect.orDie)
  const address = yield* (yield* TelegramLinks).ofUser(user.id)
  if (address?.id !== identity.link) return yield* new Forbidden({ reason: "ownerOnly" })

  const thread = ChatThread.make("telegram", identity.link)
  const chat = yield* Messenger
  const origin = { thread, userId: address.telegramUserId, raw: {} }

  if (command === "ask" && (text.trim() || identity.photo)) {
    const photo = Effect.gen(function*() {
      const session = yield* Effect.serviceOption(InstalledSession)
      if (Option.isNone(session)) return yield* new Forbidden({ reason: "missingScope" })
      const encoded = yield* session.value.invoke("telegram.commands", "photo", null)
      return yield* Schema.decodeUnknownEffect(Schema.Uint8ArrayFromBase64)(encoded)
    })
    yield* askMessage(thread, user.id, text, identity.photo ? photo : undefined)
  } else if (command === "open") {
    if (!interaction) return yield* new Forbidden({ reason: "missingScope" })
    const [source] = yield* (yield* Database).select({ preview: notificationLog.preview }).from(notificationLog)
      .where(and(
        eq(notificationLog.userId, user.id),
        eq(notificationLog.chatId, identity.link),
        eq(notificationLog.dedupe, interaction)
      ))

    if (!source?.preview) return yield* new Forbidden({ reason: "missingScope" })
    yield* chat.post(thread, source.preview)
  } else if (command === "press") {
    const [id, value] = interaction?.split(".") ?? []
    if (!id || !value || text || identity.photo) return yield* new Forbidden({ reason: "missingScope" })

    yield* ChatInteraction.Handler.use((handler) =>
      handler.click(
        ChatInteraction.ButtonClicked.make({ ...origin, id, value, messageId: assignment.id })
      )
    )
  } else {
    const id = command === "home" ? "tide" : command
    const reply = yield* ChatInteraction.Handler.use((handler) =>
      handler.command(
        ChatInteraction.CommandInvoked.make({ ...origin, id, text })
      )
    )

    if (reply._tag === "Respond") yield* chat.post(thread, reply)
  }

  return { handled: true }
})
