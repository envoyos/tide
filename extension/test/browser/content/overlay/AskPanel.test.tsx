import { RegistryProvider } from "@effect/atom-react/RegistryContext"
import { afterEach, assert, beforeEach, it, vi } from "@effect/vitest"
import { AngleId } from "@envoyos/tide-domain/ask/Angles"
import type { AccountId, ConversationId, XPostId } from "@envoyos/tide-domain/Ids"
import type { ReactNode } from "react"
import { createRoot, type Root } from "react-dom/client"
import { page, userEvent } from "vitest/browser"
import { Actions } from "../../../../src/content/overlay/Actions.tsx"
import { AskPanel } from "../../../../src/content/overlay/AskPanel.tsx"
import { DEFAULT_SETTINGS } from "../../../../src/platform/Settings.ts"
import type { Answer, Message } from "../../../../src/protocol/Messages.ts"
import type { View } from "../../../../src/protocol/Overlay.ts"
import { stubPorts } from "./Ports.ts"

const id = "account_01m9d3xr80f8dr5gymwqvafe69" as AccountId
const other = "account_01m9d3xr80f8dr5gymwqvafe70" as AccountId
const postId = "42" as XPostId
const thread = "conversation_01m9d3xr80f8dr5gymwqvafe69" as ConversationId
const otherThread = "conversation_01m9d3xr80f8dr5gymwqvafe70" as ConversationId
const view: View = {
  accounts: [{ id, handle: "sam", colour: "#112233" }, { id: other, handle: "alex", colour: "#332211" }],
  viewer: id,
  posts: [{ postId, open: { accountId: id, angle: "A new angle" }, posted: null }],
  people: []
}
const empty = { conversationId: null, turns: [], post: null }
const angle = { id: AngleId.make("angle:1"), kind: "reply", text: "The second option.", why: "Short." } as const

let host: HTMLElement
let root: Root
beforeEach(() => {
  host = document.body.appendChild(document.createElement("div"))
  root = createRoot(host)
})
afterEach(() => {
  root.unmount()
  host.remove()
  vi.unstubAllGlobals()
})

// The background, answering each message with `answer`, and the ports questions go over.
const background = (answer: (message: Message) => Answer<unknown>) => {
  const { connect, ports } = stubPorts()
  vi.stubGlobal("chrome", { runtime: { connect, sendMessage: async (message: Message) => answer(message) } })
  return ports
}
const render = (node: ReactNode) => root.render(<RegistryProvider>{node}</RegistryProvider>)
const noop = () => undefined
const button = (name: string) => page.getByRole("button", { name, exact: true })
const shows = (text: string) => vi.waitFor(() => assert.include(host.innerText, text))

it("marks only a matching post and opens its Ask panel until Escape", async () => {
  background(() => ({
    ok: true,
    value: {
      conversationId: "prior",
      turns: [{ id: "1", question: "Saved question", text: "Last answer", angles: [] }],
      post: null
    }
  }))
  const onOpen = (selected: XPostId) =>
    render(<AskPanel postId={selected} view={view} close={() => root.render(null)} />)
  const settings = DEFAULT_SETTINGS.overlay
  render(
    <>
      <Actions postId={postId} view={view} settings={settings} onOpen={onOpen} />
      <Actions postId={"43" as XPostId} view={view} settings={settings} onOpen={onOpen} />
    </>
  )
  await button("tide suggests answering for @sam: A new angle").click()
  await shows("Last answer")
  assert.strictEqual(host.querySelector("aside")?.ariaLabel, "Ask tide")
  await button("Ask as @sam").click()
  const picker = host.querySelector("[aria-label='Ask as @sam']")!
  await vi.waitFor(() => assert.strictEqual(picker.ariaExpanded, "true"))
  await userEvent.keyboard("{Escape}")
  await vi.waitFor(() => assert.strictEqual(picker.ariaExpanded, "false"))
  await userEvent.keyboard("{Escape}")
  await vi.waitFor(() => assert.isNull(host.querySelector("aside")))
})

it("shows a partial answer as it streams, then the angle returned by the extension port", async () => {
  const ports = background((message) => ({
    ok: true,
    value: message.type === "askHistory" && message.account === other
      ? {
        conversationId: otherThread,
        turns: [{ id: "2", question: "Earlier question", text: "Earlier reply", angles: [] }],
        post: null
      }
      : { conversationId: null, turns: [], post: { handle: "author", text: "From tide" } }
  }))
  render(<AskPanel postId={postId} view={view} close={noop} />)
  await button("Suggest two replies").click()
  await vi.waitFor(() =>
    assert.deepStrictEqual(ports.map((port) => port.turn), [{
      account: id,
      postId,
      conversationId: null,
      message: "Suggest two ways to answer this post."
    }])
  )
  ports[0]!.deliver({ type: "started", id: thread }, { type: "text", delta: "Try this" })
  await shows("Try this")
  ports[0]!.deliver({ type: "text", delta: " angle." }, { type: "angles", angles: [angle] }, { type: "done" })
  await shows("Try this angle.")
  await shows("The second option.")
  assert.include(host.innerText, "From tide")

  await button("Ask as @sam").click()
  await button("@alex").click()
  await shows("Earlier reply")
  assert.notInclude(host.innerText, "Try this angle.")
  await button("Shorter").click()
  await vi.waitFor(() =>
    assert.deepStrictEqual(ports[1]?.turn, {
      account: other,
      postId,
      conversationId: otherThread,
      message: "Shorter"
    })
  )
})

it("closes the port when the panel is closed mid-answer, and offers the question again", async () => {
  const ports = background(() => ({ ok: true, value: empty }))
  const close = vi.fn()
  render(<AskPanel postId={postId} view={view} close={close} />)
  await button("Suggest two replies").click()
  await vi.waitFor(() => assert.lengthOf(ports, 1))
  ports[0]!.deliver({ type: "started", id: thread }, { type: "text", delta: "Half an" })
  await shows("Half an")
  assert.isFalse(ports[0]!.closed)

  await button("Close").click()
  await vi.waitFor(() => assert.isTrue(ports[0]!.closed))
  assert.strictEqual(close.mock.calls.length, 1)
  // Closing only hides the panel: what arrived is there when it comes back.
  await shows("tide stopped answering when you closed this.")
  assert.include(host.innerText, "Half an")
  await button("Edit question").click()
  await button("Send").click()
  await vi.waitFor(() => assert.strictEqual(ports[1]?.turn?.message, "Suggest two ways to answer this post."))
})

it("says the connection was lost when the port closes before the answer ends", async () => {
  const ports = background(() => ({ ok: true, value: empty }))
  render(<AskPanel postId={postId} view={view} close={noop} />)
  await button("Suggest two replies").click()
  await vi.waitFor(() => assert.lengthOf(ports, 1))
  ports[0]!.deliver({ type: "started", id: thread }, { type: "text", delta: "Half an" })
  ports[0]!.drop()
  await shows("Lost the connection to tide.")
  assert.include(host.innerText, "Half an")
})

it("says why history and Keep failed, and each works when tried again", async () => {
  const failed = new Set<string>()
  const ports = background(({ type }) => {
    if (!failed.has(type)) {
      failed.add(type)
      return { ok: false, reason: "diskFull" }
    }
    return { ok: true, value: type === "keepAngle" ? { kept: true } : empty }
  })
  render(<AskPanel postId={postId} view={view} close={noop} />)
  await shows("This computer's disk is full.")
  await button("Retry").click()
  await button("Suggest two replies").click()
  await vi.waitFor(() => assert.lengthOf(ports, 1))
  assert.notInclude(host.innerText, "disk is full")
  ports[0]!.deliver({ type: "started", id: thread }, { type: "angles", angles: [angle] }, { type: "done" })

  await button("Keep").click()
  await shows("This computer's disk is full.")
  await button("Keep").click()
  await shows("Kept")
  assert.notInclude(host.innerText, "disk is full")
})
