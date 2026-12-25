import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import { flushSync } from "react-dom"
import { userEvent } from "vitest/browser"
import type { PageRecord } from "../../../../src/capture/PageRecord.ts"
import { hostAt } from "../../../../src/content/overlay/Host.ts"
import { watchInterface } from "../../../../src/content/page/Interface.ts"
import home from "../../../fixtures/x/home.html?raw"

const page = document.createElement("div")
// Links stay on the test page.
page.addEventListener("click", (event) => event.preventDefault())
const path = location.href
let records: Array<PageRecord>
let lifetime: AbortController
beforeEach(() => {
  history.replaceState(null, "", "/home")
  page.innerHTML = home
  document.body.append(page)
  records = []
  lifetime = new AbortController()
  watchInterface(document, (record) => records.push(record), lifetime.signal)
})
afterEach(() => {
  lifetime.abort()
  page.remove()
  vi.unstubAllGlobals()
  history.replaceState(null, "", path)
})

// The tab gaining focus as the test types is not what these tests are about.
const actions = () =>
  records.map((record) => record.kind === "ui" ? record.action : record.kind).filter((action) =>
    !action.startsWith("tab:")
  )

describe("watchInterface", () => {
  it("never logs what is typed into tide's own panel, inside its closed shadow root", async () => {
    const host = hostAt(document.body)
    let input: HTMLInputElement | null = null
    flushSync(() => host.root.render(<input aria-label="Ask" ref={(element) => void (input = element)} />))
    input!.focus()

    await userEvent.keyboard("is this a scam?{Enter}")
    host.remove()

    assert.deepStrictEqual(actions(), [])
  })

  it("treats keys inside another closed shadow root as typing", async () => {
    const host = document.createElement("span")
    const shadow = host.attachShadow({ mode: "closed" })
    const input = document.createElement("input")
    shadow.append(input)
    page.append(host)
    // The isolated world sees inside closed roots through `chrome.dom`, which a test page lacks.
    vi.stubGlobal("chrome", { dom: { openOrClosedShadowRoot: (element: Element) => element === host ? shadow : null } })
    input.focus()

    await userEvent.keyboard("hunter2")

    assert.deepStrictEqual(actions(), [])
  })

  it("keeps X's shortcuts on the page", async () => {
    document.body.focus()

    await userEvent.keyboard("j")

    assert.deepStrictEqual(actions(), ["key:j"])
  })

  it("never records clicks or posts in the messages drawer", () => {
    const drawer = page.querySelector<HTMLElement>("[data-testid='DMDrawer']")!
    drawer.querySelector<HTMLElement>("[data-testid='conversation']")!.click()
    drawer.querySelector<HTMLElement>("article time")!.click()
    drawer.querySelector<HTMLElement>("[data-testid='tweetButton']")!.click()

    page.querySelector<HTMLElement>("[data-testid='reply']")!.click()

    assert.deepStrictEqual(actions(), ["reply"])
  })

  it("records a click into the composer without the draft", () => {
    page.querySelector<HTMLElement>("#composer [data-testid='tweetTextarea_0']")!.click()

    assert.strictEqual(records.length, 1)
    const [record] = records
    assert.strictEqual(record?.kind === "ui" && record.action, "tweetTextarea_0")
    assert.notInclude(JSON.stringify(record), "My own draft")
  })
})
