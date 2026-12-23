import { afterEach, assert, beforeEach, describe, it } from "@effect/vitest"
import { userEvent } from "vitest/browser"
import type { PageRecord } from "../../../src/capture/PageRecord.ts"
import { watchInterface } from "../../../src/page/Interface.ts"
import home from "../../fixtures/x/home.html?raw"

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
  history.replaceState(null, "", path)
})

// The tab gaining focus as the test types is not what these tests are about.
const actions = () =>
  records.map((record) => record.kind === "ui" ? record.action : record.kind).filter((action) =>
    !action.startsWith("tab:")
  )

describe("watchInterface", () => {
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
})
