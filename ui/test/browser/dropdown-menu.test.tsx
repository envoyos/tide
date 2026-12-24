import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../src/dropdown-menu.tsx"
import "./kit.css"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

/** Whether the open menu's shortcut hint shows. */
const shortcutShown = async (presentation: "popover" | "sheet") => {
  const host = document.createElement("div")
  await act(async () =>
    mount(host).render(
      <DropdownMenu presentation={presentation}>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem shortcut="e">Edit</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  )
  await userEvent.click(host.querySelector("button")!)
  const shortcut = document.querySelector<HTMLElement>("[data-slot=menu-shortcut]")!
  return getComputedStyle(shortcut).display !== "none"
}

describe("DropdownMenu", () => {
  it("shows an item's shortcut in a popover, and hides it in a phone's sheet, which has no keyboard", async () => {
    assert.isTrue(await shortcutShown("popover"))
    await unmountAll()
    assert.isFalse(await shortcutShown("sheet"))
  })
})
