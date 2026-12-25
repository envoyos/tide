import { assert, it, vi } from "@effect/vitest"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { Check } from "../../../../src/content/overlay/Check.tsx"
import type { Message } from "../../../../src/protocol/Messages.ts"
import home from "../../../fixtures/x/home.html?raw"

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const press = async (host: Element) => {
  const button = host.querySelector("button")!
  await act(async () => button.click())
  await vi.waitFor(async () => {
    await act(async () => undefined)
    assert.isFalse(button.disabled)
  })
}

it("reads and sends the public draft only when Check is pressed, then shows the notes", async () => {
  const page = document.body.appendChild(document.createElement("div"))
  page.innerHTML = home
  const editor = page.querySelector<HTMLElement>("#composer [contenteditable]")!
  const button = page.querySelector("#composer button")!
  const host = page.appendChild(document.createElement("div"))
  const root = createRoot(host)
  const sent: Array<Message> = []
  const reads: Array<string> = []
  const text = editor.innerText
  Object.defineProperty(editor, "innerText", {
    get: () => {
      reads.push(text)
      return text
    }
  })
  const previous = globalThis.chrome
  const account = "account_01m9d3xr80f8dr5gymwqvafe69"
  Object.assign(globalThis, {
    chrome: {
      runtime: {
        sendMessage: async (message: Message) => {
          sent.push(message)
          return {
            ok: true,
            value: message.type === "overlayRead"
              ? { viewer: account }
              : { notes: [{ issue: "Too long", suggestion: "Trim it.", line: null }] }
          }
        }
      }
    }
  })
  try {
    await act(async () => root.render(<Check button={button} />))
    assert.deepStrictEqual(reads, [])
    assert.deepStrictEqual(sent, [])
    await press(host)
    assert.deepStrictEqual(reads, ["My own draft"])
    assert.deepStrictEqual(sent.filter((m) => m.type === "askCheck"), [{
      type: "askCheck",
      account,
      text: "My own draft"
    }])
    assert.strictEqual(host.querySelector("li")?.innerText.replace(/\s/g, ""), "ToolongTrimit.")
  } finally {
    Object.assign(globalThis, { chrome: previous })
    act(() => root.unmount())
    page.remove()
  }
})

it("says why the check failed, and checks when pressed again", async () => {
  const page = document.body.appendChild(document.createElement("div"))
  page.innerHTML = home
  const host = page.appendChild(document.createElement("div"))
  const root = createRoot(host)
  let failing = true
  vi.stubGlobal("chrome", {
    runtime: {
      sendMessage: async (message: Message) =>
        message.type === "overlayRead"
          ? { ok: true, value: { viewer: "account_01m9d3xr80f8dr5gymwqvafe69" } }
          : failing
          ? { ok: false, reason: "unavailable" }
          : { ok: true, value: { notes: [{ issue: "Too long", suggestion: "Trim it.", line: null }] } }
    }
  })
  try {
    await act(async () => root.render(<Check button={page.querySelector("#composer button")!} />))
    await press(host)
    assert.include(host.innerText, "The browser couldn't open tide's storage.")
    assert.isNull(host.querySelector("li"))

    failing = false
    await press(host)
    assert.notInclude(host.innerText, "couldn't open")
    assert.include(host.innerText, "Too long")
  } finally {
    vi.unstubAllGlobals()
    act(() => root.unmount())
    page.remove()
  }
})
