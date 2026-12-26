import { MAX_MESSAGE_LENGTH } from "@envoyos/tide-domain/ask/Conversation"
import { postIdOfLink } from "@envoyos/tide-domain/ask/Subjects"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { PHOTO_LATER, SEND_A_PHOTO } from "@envoyos/tide-domain/telegram/Messages"
import type * as ChatThread from "effect/chat/ChatThread"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import { Screenshots } from "../ask/Screenshots.ts"
import { AskChat } from "./AskChat.ts"
import { Messenger } from "./Messenger.ts"

/** @internal */
export const NOT_LINKED = "Connect Telegram in Console to use Tide."

// Why a photo wasn't stored: no room for it, not a photo Tide takes, or storage down.
const UNSAVED = {
  Conflict: "Your storage is full. Remove a file before sending another photo.",
  InvalidRequest: SEND_A_PHOTO,
  Unavailable: PHOTO_LATER
} as const

/**
 * Text continues the conversation. A photo or a post link starts a new one.
 *
 * @stability experimental
 * @category operations
 * @since 0.0.1
 */
export const askMessage = Effect.fn("Tide.Telegram.ask")(function*(
  thread: ChatThread.ChatThread,
  userId: UserId,
  message: string,
  photo?: Effect.Effect<Uint8Array, unknown>
) {
  const chat = yield* Messenger
  const say = (markdown: string) => chat.post(thread, { markdown })
  const ask = yield* AskChat
  const text = message.trim()
  if (text.length > MAX_MESSAGE_LENGTH) {
    yield* say(`Send a question of up to ${MAX_MESSAGE_LENGTH} characters.`)
    return
  }

  if (photo) {
    const bytes = yield* Effect.result(photo)
    if (bytes._tag === "Failure") {
      yield* Effect.logWarning("A Telegram photo couldn't be downloaded", bytes.failure)
      yield* say(PHOTO_LATER)
      return
    }
    const screenshots = yield* Screenshots
    const saved = yield* Effect.result(screenshots.put(userId, bytes.success))
    if (saved._tag === "Failure") {
      yield* say(UNSAVED[saved.failure._tag])
      return
    }
    return yield* ask.turn({
      thread,
      userId,
      text: text || "Help me reply",
      subject: { _tag: "Screenshot", mediaId: saved.success }
    })
  }

  const url = text.split(/\s+/).find((word) => word.length <= 2000 && Option.isSome(postIdOfLink(word)))
  yield* ask.turn({ thread, userId, text, ...(url === undefined ? {} : { subject: { _tag: "Link" as const, url } }) })
})
