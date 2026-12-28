/**
 * The background service worker: wires Chrome's events to the recorder and the uploader. A sync and a sweep run every
 * 30 seconds (Chrome's shortest alarm), a sync also when much is queued and when the popup asks.
 *
 * Chrome wakes the worker only for listeners added as it starts, so every listener is added here at once and its work
 * runs on the one runtime.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as Layer from "effect/Layer"
import * as ManagedRuntime from "effect/ManagedRuntime"
import { Archive } from "../archive/Archive.ts"
import { eraseOldTokens, onSettingsChanged, SettingsStore } from "../platform/Settings.ts"
import { ASK_PORT } from "../protocol/Overlay.ts"
import { answer, converse, originOf } from "./Answers.ts"
import { logDefect } from "./Defects.ts"
import { joinOpenTabs } from "./OpenTabs.ts"
import { Overlay } from "./Overlay.ts"
import { Queue } from "./Queue.ts"
import { Recorder } from "./Recorder.ts"
import { Tally } from "./Tally.ts"
import { Tide } from "./Tide.ts"
import { Uploader } from "./Uploader.ts"

const ALARM = "sync"

// Part of every service worker. TypeScript's page types, which the rest of the extension needs, leave it out.
declare const skipWaiting: () => Promise<void>

// After an update, a message sent as the browser starts wakes the last build's worker, whose file is gone. This one
// would wait behind it until the next restart, with nothing to answer the popup or X. It takes over at once.
self.addEventListener("install", () => {
  // Not on the runtime below, which opens the storage first.
  Effect.runFork(
    Effect.catchCause(Effect.tryPromise(() => skipWaiting()), logDefect("The background couldn't take over"))
  )
})

const runtime = ManagedRuntime.make(
  Layer.merge(Recorder.layer, Overlay.layer).pipe(
    Layer.provideMerge(Layer.merge(Uploader.layer, Layer.merge(Archive.layer, Tally.layer))),
    Layer.provideMerge(Layer.mergeAll(Queue.layer, SettingsStore.layer, Tide.layer)),
    Layer.provide(FetchHttpClient.layer)
  )
)

// Runs an event's work. No one waits for it: a defect is logged here, and the popup says what failed for a known reason.
const run = <E>(
  event: string,
  work: Effect.Effect<unknown, E, ManagedRuntime.ManagedRuntime.Services<typeof runtime>>
) => runtime.runFork(Effect.catchCause(work, logDefect(`The background failed on ${event}`)))

const sweep = Effect.flatMap(Recorder, (recorder) => recorder.sweep)

// Chrome may drop alarms when it restarts: without this one, uploads would wait for the popup.
run(
  "start",
  Effect.tryPromise(async () => {
    if (await chrome.alarms.get(ALARM) === undefined) await chrome.alarms.create(ALARM, { periodInMinutes: 0.5 })
  })
)
// Nothing more to do: being listened to is what starts the worker with the browser.
chrome.runtime.onStartup.addListener(() => {})

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install" || reason === "update") run("joining open tabs", joinOpenTabs(reason))
  run(
    "install",
    Effect.gen(function*() {
      yield* eraseOldTokens
      yield* (yield* Uploader).configure(yield* (yield* SettingsStore).read)
    })
  )
})

chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name !== ALARM) return
  run("sync", Effect.flatMap(Uploader, (uploader) => uploader.sync(false)))
  run("sweep", sweep)
})

onSettingsChanged((settings) => {
  run("a settings change", Effect.flatMap(Uploader, (uploader) => uploader.follow(settings)))
  // A shorter keep-local duration applies at once.
  run("sweep", sweep)
})

chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
  runtime.runFork(Effect.map(answer(message, sender), respond))
  // The answer comes later: Chrome keeps the channel open, and the worker alive, until `respond` is called.
  return true
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== ASK_PORT || originOf(port.sender) !== "tab") return

  // The panel closing its port stops the answer.
  const closed = new AbortController()
  // Reading the reason tells Chrome it was seen: the page going into the back-forward cache is one, and no error.
  port.onDisconnect.addListener(() => closed.abort(chrome.runtime.lastError))

  const start = (turn: unknown) => {
    port.onMessage.removeListener(start)
    runtime.runFork(
      converse(turn, (reply) => {
        if (!closed.signal.aborted) port.postMessage(reply)
      }),
      { signal: closed.signal }
    )
  }
  port.onMessage.addListener(start)
})
