import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Ref from "effect/Ref"
import { answer } from "../../../src/background/Answers.ts"
import { Queue } from "../../../src/background/Queue.ts"
import { StorageError } from "../../../src/platform/StorageError.ts"
import type { Answer, Message } from "../../../src/protocol/Messages.ts"
import type { Status } from "../../../src/protocol/Status.ts"
import { withBackground } from "../../utils/Background.ts"
import { EXTENSION_ID, EXTENSION_URL, stubChrome } from "../../utils/Chrome.ts"
import { freshQueue } from "../../utils/TestQueue.ts"

const tab = { id: 1 } as chrome.tabs.Tab
const FROM_X = { id: EXTENSION_ID, url: "https://x.com/home", tab }
const FROM_POPUP = { id: EXTENSION_ID, url: `${EXTENSION_URL}popup.html` }
// The options page opens in a tab of its own.
const FROM_OPTIONS = { id: EXTENSION_ID, url: `${EXTENSION_URL}options.html`, tab }

const unreachable: typeof fetch = () => Promise.reject(new TypeError("Failed to fetch"))

// The queue on a disk with no room for the first capture.
const fullAtFirst = Layer.effect(
  Queue,
  Effect.gen(function*() {
    const queue = yield* Queue
    const full = yield* Ref.make(true)
    return Queue.of({
      ...queue,
      add: (connection, records) =>
        Effect.flatMap(Ref.getAndSet(full, false), (now) =>
          now
            ? Effect.fail(StorageError.of("tide", new DOMException("No room", "QuotaExceededError")))
            : queue.add(connection, records))
    })
  })
).pipe(Layer.provide(freshQueue()))

const captured: Message = {
  type: "captured",
  records: [{ kind: "nav", url: "https://x.com/home", how: "load" }],
  viewerHandle: undefined,
  pageViewerId: null
}

it.effect("who may ask what: the popup and options manage tide, a tab on X only captures and shows the overlay", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    const pair: Message = { type: "pair", serverUrl: "https://evil.example", code: "ABCD-2345" }
    const reasonOf = (answer: Answer<unknown>) => answer.ok ? "answered" : answer.reason
    const ask = (message: unknown, sender: Parameters<typeof answer>[1]) =>
      Effect.map(answer(message, sender), reasonOf)

    const reasons = yield* withBackground(
      Effect.all({
        popupStatus: ask({ type: "status" }, FROM_POPUP),
        optionsClear: ask({ type: "clear" }, FROM_OPTIONS),
        tabCapture: ask(captured, FROM_X),
        tabPair: ask(pair, FROM_X),
        tabClear: ask({ type: "clear" }, FROM_X),
        popupCapture: ask(captured, FROM_POPUP),
        otherExtension: ask({ type: "status" }, { ...FROM_POPUP, id: "b".repeat(32) }),
        unknownMessage: ask({ type: "wipe" }, FROM_POPUP)
      }),
      unreachable
    )

    assert.deepStrictEqual(reasons, {
      popupStatus: "answered",
      optionsClear: "answered",
      tabCapture: "answered",
      tabPair: "refused",
      tabClear: "refused",
      popupCapture: "refused",
      otherExtension: "refused",
      unknownMessage: "invalid"
    })
  }))

it.effect("a capture with the disk full: the tab is told why, the status shows it, and sent again it is kept once with its own time and account", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    const delayed = { capturedAt: Date.UTC(2026, 11, 9, 10), viewerId: "42" }
    const failureShown = Effect.map(
      answer({ type: "status" }, FROM_POPUP),
      (answer) => (answer as Extract<Answer<Status>, { ok: true }>).value.captureFailure
    )

    const [first, shown, again, after, batch] = yield* withBackground(
      Effect.gen(function*() {
        const first = yield* answer(captured, FROM_X)
        const shown = yield* failureShown
        const again = yield* answer({ ...captured, delayed }, FROM_X)
        const after = yield* failureShown
        return [first, shown, again, after, yield* (yield* Queue).next({ records: 10, bytes: 1_000_000 })] as const
      }),
      unreachable,
      { queue: fullAtFirst }
    )

    assert.deepStrictEqual([first, shown], [{ ok: false, reason: "diskFull" }, "diskFull"])
    assert.deepStrictEqual([again, after], [{ ok: true, value: null }, null])
    assert.deepStrictEqual(
      batch?.records.map(({ capturedAt, viewerId }) => ({ capturedAt, viewerId: String(viewerId) })),
      [delayed]
    )
  }))
