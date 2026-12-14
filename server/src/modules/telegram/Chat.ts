import { MAX_MESSAGE_LENGTH } from "@envoyos/tide-domain/ask/Conversation"
import { postIdOfLink } from "@envoyos/tide-domain/ask/Subjects"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { SEND_A_PHOTO } from "@envoyos/tide-domain/telegram/Messages"
import type * as ChatThread from "effect/chat/ChatThread"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import { Screenshots } from "../ask/Screenshots.ts"
import { AskChat } from "./AskChat.ts"
import { Messenger } from "./Messenger.ts"

/** @internal */
export const NOT_LINKED = "Connect Telegram in Console to use Tide."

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
    const bytes = yield* Effect.option(photo)
    if (Option.isNone(bytes)) {
      yield* say(SEND_A_PHOTO)
      return
    }
    const screenshots = yield* Screenshots
    const saved = yield* Effect.result(screenshots.put(userId, bytes.value))
    if (saved._tag === "Failure") {
      yield* say(
        saved.failure._tag === "Conflict"
          ? "Your storage is full. Remove a file before sending another photo."
          : SEND_A_PHOTO
      )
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
