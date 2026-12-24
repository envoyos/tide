import { afterEach, describe, expect, it } from "@effect/vitest"
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import { act } from "react"

import { GrowthTabs } from "../../../src/features/growth/components/GrowthTabs.tsx"
import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

// The browser project has no Tailwind build: a phone-wide row that scrolls sideways, as the kit draws it.
const style = document.createElement("style")
style.textContent = `
  [role="tablist"] { display: flex; overflow-x: auto; width: 390px; }
  [role="tab"] { display: block; flex: none; width: 120px; }
`
afterEach(async () => {
  await unmountAll()
  style.remove()
})

const open = async (path: string) => {
  document.head.append(style)
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <GrowthTabs account={undefined} /> }),
    history: createMemoryHistory({ initialEntries: [path] })
  })
  await act(async () => mount(document.createElement("div")).render(<RouterProvider router={router} />))
  return router
}

// Whether the selected tab sits wholly inside the row's visible part.
const selectedInView = () => {
  const list = document.querySelector("[role='tablist']")!.getBoundingClientRect()
  const tab = document.querySelector("[role='tab'][aria-selected='true']")?.getBoundingClientRect()
  return tab !== undefined && tab.left >= list.left - 1 && tab.right <= list.right + 1
}

describe("GrowthTabs", () => {
  it("scrolls the selected tab into view on a phone, on load and when the tab changes", async () => {
    const router = await open("/growth/niche")
    await expect.poll(selectedInView).toBe(true)

    await act(() => router.navigate({ to: "/growth" }))
    await expect.poll(selectedInView).toBe(true)
  })
})
