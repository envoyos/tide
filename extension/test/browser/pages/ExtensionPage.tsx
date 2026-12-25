// One of the extension's pages in the test page, with the browser and the background behind it stubbed.
import { RegistryProvider } from "@effect/atom-react/RegistryContext"
import * as Effect from "effect/Effect"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { DEFAULT_SETTINGS, type Settings } from "../../../src/platform/Settings.ts"
import type { Answer, PageMessage } from "../../../src/protocol/Messages.ts"
import type { Status } from "../../../src/protocol/Status.ts"
import { stubChrome } from "../../utils/Chrome.ts"

export const STATUS: Status = {
  connection: "connected",
  identity: null,
  queued: { records: 3, bytes: 300 },
  lastUpload: null,
  lastError: null,
  retryAt: null,
  droppedOldest: 0,
  setAside: 0,
  paused: false,
  offline: false,
  keepLocal: "off",
  kept: { records: 7, bytes: 700 },
  today: [],
  handles: [],
  captureFailure: null
}

type Answers = { readonly [K in PageMessage["type"]]?: () => Answer<unknown> }

/** Shows `page` until the test's scope closes. A message with no answer in `answers` gets the {@link STATUS}. */
export const show = Effect.fnUntraced(function*(page: ReactNode, answers: Answers = {}) {
  const settings: Settings = { ...DEFAULT_SETTINGS, serverUrl: "https://tide.example.com" }
  const stored = yield* stubChrome({ settings })
  const sent: Array<PageMessage["type"]> = []
  Object.assign(chrome.runtime, {
    sendMessage: async (message: PageMessage) => {
      sent.push(message.type)
      return answers[message.type]?.() ?? { ok: true, value: STATUS }
    }
  })
  yield* Effect.acquireRelease(
    Effect.sync(() => {
      const host = document.body.appendChild(document.createElement("div"))
      const root = createRoot(host)
      root.render(<RegistryProvider>{page}</RegistryProvider>)
      return { host, root }
    }),
    ({ host, root }) =>
      Effect.sync(() => {
        root.unmount()
        host.remove()
      })
  )
  return {
    /** The types of the messages the background got, in order. */
    sent,
    settings: () => stored["settings"] as Settings
  }
})
