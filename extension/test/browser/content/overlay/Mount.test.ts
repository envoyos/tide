import { afterEach, assert, beforeEach, it, type MockInstance, vi } from "@effect/vitest"
import type { AccountId, XPostId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import { mount } from "../../../../src/content/overlay/Mount.tsx"
import { DEFAULT_SETTINGS } from "../../../../src/platform/Settings.ts"
import type { Answer, Message } from "../../../../src/protocol/Messages.ts"
import type { OverlayRead, View } from "../../../../src/protocol/Overlay.ts"
import home from "../../../fixtures/x/home.html?raw"
import { stubPorts } from "./Ports.ts"

const page = document.createElement("div")
const path = location.href
// tide's roots are closed to X's page; the test looks inside them.
let shadows: MockInstance<Element["attachShadow"]>
beforeEach(() => {
  history.replaceState(null, "", "/home")
  page.innerHTML = home
  document.body.append(page)
  shadows = vi.spyOn(Element.prototype, "attachShadow")
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  page.remove()
  history.replaceState(null, "", path)
})

const account = "account_01m9d3xr80f8dr5gymwqvafe69" as AccountId
const viewSaying = (angle: string): View => ({
  accounts: [{ id: account, handle: "sam", colour: "#112233" }],
  viewer: account,
  posts: [{ postId: "42" as XPostId, posted: null, open: { accountId: account, angle } }],
  people: []
})
const eventually = <A>(check: () => A) => Effect.promise(() => vi.waitFor(check, { timeout: 3000 }))
const inTide = (selector: string) =>
  shadows.mock.results.flatMap(({ value }) =>
    value instanceof ShadowRoot && value.host.isConnected ? [...value.querySelectorAll<HTMLElement>(selector)] : []
  )
const press = (label: string) =>
  eventually(() => {
    const button = inTide("button").find((button) => (button.ariaLabel ?? button.innerText) === label)
    assert.isDefined(button)
    button.click()
  })

it.live(
  "keeps the newest answer about the page when an older one arrives after it",
  Effect.fnUntraced(function*() {
    const reads: Array<{ readonly read: OverlayRead; readonly answer: (view: Answer<View>) => void }> = []
    vi.stubGlobal("chrome", {
      runtime: {
        sendMessage: (read: OverlayRead) =>
          new Promise((resolve) => {
            reads.push({ read, answer: resolve })
          })
      }
    })
    yield* mount(DEFAULT_SETTINGS.overlay)
    yield* eventually(() => assert.lengthOf(reads, 1))
    const next = page.querySelector("article")!.cloneNode(true) as HTMLElement
    next.querySelector("a[href*='/status/']")!.setAttribute("href", "/sam/status/43")
    page.querySelector("article")!.after(next)
    yield* eventually(() => assert.lengthOf(reads, 2))
    assert.sameMembers([...reads[1]!.read.postIds], ["42", "43"])

    const dots = () => inTide("[data-slot=post-dot] button").map((dot) => dot.ariaLabel)
    reads[1]!.answer({ ok: true, value: viewSaying("New") })
    yield* eventually(() => assert.deepStrictEqual(dots(), ["tide suggests answering for @sam: New"]))
    reads[0]!.answer({ ok: true, value: viewSaying("Old") })
    // Long enough for the overlay to draw a view it took.
    yield* Effect.sleep("400 millis")
    assert.deepStrictEqual(dots(), ["tide suggests answering for @sam: New"])
  })
)

it.live(
  "stops the answer and takes the panel away as soon as the page is private",
  Effect.fnUntraced(function*() {
    const { connect, ports } = stubPorts()
    vi.stubGlobal("chrome", {
      runtime: {
        connect,
        sendMessage: async (message: Message) => ({
          ok: true,
          value: message.type === "askHistory" ? { conversationId: null, turns: [], post: null } : viewSaying("New")
        })
      }
    })
    yield* mount(DEFAULT_SETTINGS.overlay)
    yield* press("Ask tide")
    yield* press("Suggest two replies")
    yield* eventually(() => assert.isDefined(ports[0]?.turn))
    assert.isFalse(ports[0]!.closed)

    history.replaceState(null, "", "/messages")
    window.dispatchEvent(new PopStateEvent("popstate"))
    assert.isTrue(ports[0]!.closed)
    assert.deepStrictEqual(inTide("*"), [])
  })
)
