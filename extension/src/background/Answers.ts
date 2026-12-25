/**
 * Answers the messages the extension's other parts send: decodes each, checks that its sender may ask it, and turns
 * every failure into a reason the sender can act on.
 * @stability unstable
 * @since 0.0.1
 */
import { pairingCodeOf } from "@envoyos/tide-domain/devices/Pairing"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { Archive } from "../archive/Archive.ts"
import { serverOrigin, SettingsStore } from "../platform/Settings.ts"
import type { StorageError } from "../platform/StorageError.ts"
import {
  type Answer,
  type Answers,
  type FailureReason,
  PageMessage,
  type PageMessage as PageMessageType,
  TabMessage,
  type TabMessage as TabMessageType
} from "../protocol/Messages.ts"
import { type Reply, Turn } from "../protocol/Overlay.ts"
import { Overlay } from "./Overlay.ts"
import { Recorder } from "./Recorder.ts"
import { Uploader } from "./Uploader.ts"

/** Whom a message came from, as the browser says. */
type Sender = Pick<chrome.runtime.MessageSender, "id" | "url" | "tab">

/**
 * Where a message came from: one of the extension's own pages, or its scripts in a tab. The browser sets the address,
 * so a page of X can't pass for the popup. `null` for anything else.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const originOf = (sender: Sender | undefined): "page" | "tab" | null => {
  if (sender?.id !== chrome.runtime.id) return null
  if (sender.url?.startsWith(chrome.runtime.getURL("")) === true) return "page"
  return sender.tab === undefined ? null : "tab"
}

const answerPage = Effect.fnUntraced(function*(message: PageMessageType) {
  const uploader = yield* Uploader
  const recorder = yield* Recorder
  switch (message.type) {
    case "status":
      return yield* recorder.status
    case "sync":
      yield* uploader.configure(yield* (yield* SettingsStore).read)
      yield* uploader.sync(true)
      return yield* recorder.status
    case "pair": {
      const serverUrl = serverOrigin(message.serverUrl)
      const code = pairingCodeOf(message.code)
      if (serverUrl === undefined) return { outcome: "unreachable" } satisfies Answers["pair"]
      if (Option.isNone(code)) return { outcome: "unknownCode" } satisfies Answers["pair"]
      return yield* uploader.pair(serverUrl, code.value)
    }
    case "clear":
      yield* (yield* Archive).clear
      return yield* recorder.status
  }
})

const answerTab = Effect.fnUntraced(function*(message: TabMessageType) {
  switch (message.type) {
    case "captured":
      yield* (yield* Recorder).capture(message)
      return null
    case "overlayRead":
      return yield* (yield* Overlay).read(message)
    case "askHistory":
      return yield* (yield* Overlay).history(message)
    case "askCheck":
      return yield* (yield* Overlay).check(message)
    case "keepAngle":
      return yield* (yield* Overlay).keep(message)
  }
})

const isMessage = Schema.is(Schema.Union([PageMessage, TabMessage]))
const isPageMessage = Schema.is(PageMessage)
const isTabMessage = Schema.is(TabMessage)

const failed = (reason: FailureReason): Answer<never> => ({ ok: false, reason })

/**
 * Answers `message` from `sender`. Never fails: whatever goes wrong is in the answer, and in the background's log.
 * @stability unstable
 * @category handlers
 * @since 0.0.1
 */
export const answer = Effect.fn("Background.answer")(function*(message: unknown, sender: Sender) {
  if (!isMessage(message)) return failed("invalid")
  const origin = originOf(sender)
  const answered: Effect.Effect<unknown, StorageError, Archive | Overlay | Recorder | SettingsStore | Uploader> | null =
    origin === "page" && isPageMessage(message)
      ? answerPage(message)
      : origin === "tab" && isTabMessage(message)
      ? answerTab(message)
      : null
  if (answered === null) return failed("refused")

  return yield* answered.pipe(
    Effect.map((value): Answer<unknown> => ({ ok: true, value })),
    Effect.tapCause((cause) => Effect.logError(`The background failed to answer "${message.type}"`, cause)),
    Effect.catch((error) => Effect.succeed(failed(error.reason))),
    Effect.catchDefect(() => Effect.succeed(failed("failed")))
  )
})

/**
 * Answers a question sent over an ask port, piece by piece through `send`; the last piece is a `done` or a `problem`.
 * @stability unstable
 * @category handlers
 * @since 0.0.1
 */
export const converse = Effect.fn("Background.converse")(
  function*(turn: unknown, send: (reply: Reply) => void) {
    const question = yield* Schema.decodeUnknownEffect(Turn)(turn)
    yield* (yield* Overlay).turn(question, send)
  },
  (effect, _, send) =>
    effect.pipe(
      Effect.tapCause((cause) => Effect.logError("The background failed to answer a question", cause)),
      Effect.catchCause(() =>
        Effect.sync(() => send({ type: "problem", problem: "tide couldn't complete this. Try again." }))
      )
    )
)
