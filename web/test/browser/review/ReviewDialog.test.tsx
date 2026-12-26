// Share for review over the preview's mock API, with the requests to hold, lose or watch.
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { Toaster } from "@envoyos/tide-ui/toaster"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act, useState } from "react"
import { page, userEvent } from "vitest/browser"

import { ReviewDialog } from "../../../src/features/review/components/ReviewDialog.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { ACTIONS } from "../../../src/preview/actions.ts"
import { mockApi } from "../../../src/preview/server/MockApi.ts"
import { PreviewStore } from "../../../src/preview/store.ts"
import { createAccount } from "../../../src/preview/world/setup.ts"
import { arriveSuggestion } from "../../../src/preview/world/toggles.ts"
import { holdDate, NOW } from "../../utils/FixedTime.ts"
import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const disposals: Array<() => Promise<void>> = []
beforeEach(() => holdDate())
afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  await Promise.all(disposals.splice(0).map((dispose) => dispose()))
})

/** Opens the dialog on a post's draft. `through` stands between it and the mock API. */
const open = async (
  through: (request: Request, answer: () => Promise<Response>) => Promise<Response>
) => {
  sessionStorage.clear()
  const store = new PreviewStore("newPerson", ACTIONS, NOW, "Europe/London")
  store.act(createAccount(JSON.stringify({ handle: "keeper", colour: "#6461e8" })))
  store.act(arriveSuggestion(store.world.accounts.at(-1)!.account.id, "post", NOW - 1_000))
  const { suggestion } = store.world.suggestions[0]!
  const api = mockApi(store)
  disposals.push(() => api.dispose())
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    return through(request, () => api.handler(request))
  })
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })

  function Row() {
    const [shown, setShown] = useState(true)
    return (
      <>
        {shown && <ReviewDialog suggestion={suggestion} onOpenChange={setShown} />}
        <Toaster />
      </>
    )
  }
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <Row />
      </RegistryContext.Provider>
    )
  )
  return { reviews: () => store.world.reviews }
}

const approve = async () => {
  await userEvent.click(page.getByRole("button", { name: "Preview" }))
  await userEvent.click(page.getByRole("button", { name: "Approve and create link" }))
}

describe("ReviewDialog", () => {
  it("closed while its list loads: stops the request", async () => {
    let list: Request | undefined
    await open((request) => {
      list = request
      return new Promise(() => {})
    })

    await expect.poll(() => list?.signal.aborted).toBe(false)
    await userEvent.keyboard("{Escape}")

    await expect.poll(() => list?.signal.aborted).toBe(true)
  })

  it("closed while the link is being made: still made, and offered once to copy", async () => {
    let finish = () => {}
    const { reviews } = await open(async (request, answer) => {
      if (request.method === "POST") {
        await new Promise<void>((resolve) => {
          finish = resolve
        })
      }
      return answer()
    })
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()

    await approve()
    await userEvent.keyboard("{Escape}")
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
    finish()

    await userEvent.click(page.getByRole("button", { name: "Copy link" }))
    const [review] = reviews()
    assert.isDefined(review)
    assert.include(write.mock.calls[0]?.[0], review.share)
  })

  it("the answer to an approval is lost: goes back to the list, which shows the link it made", async () => {
    await open(async (request, answer) => {
      const response = await answer()
      if (request.method === "POST") throw new TypeError("Failed to fetch")
      return response
    })

    await approve()

    await expect.element(page.getByText("Tide didn’t confirm the link", { exact: false })).toBeVisible()
    await expect.element(page.getByRole("button", { name: "Revoke link" })).toBeVisible()
    await expect.element(page.getByRole("button", { name: "Approve and create link" })).not.toBeInTheDocument()
  })

  it("sharing turned off after the dialog opened: says who can allow it", async () => {
    await open((request, answer) =>
      request.method === "POST"
        ? Promise.resolve(Response.json({ _tag: "ReviewsOff", reason: "notGranted" }, { status: 403 }))
        : answer()
    )

    await approve()

    await expect.element(page.getByText("Allow it in Console", { exact: false })).toBeVisible()
  })
})
