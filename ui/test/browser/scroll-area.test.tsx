import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { ScrollArea } from "../../src/scroll-area.tsx"
import "./kit.css"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("ScrollArea", () => {
  it("shows its scrollbar faintly while the keyboard focuses inside it", async () => {
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(
        <ScrollArea className="h-24 w-48">
          {Array.from({ length: 12 }, (_, index) => (
            <a key={index} href={`#row-${index}`} className="block h-8">Row {index}</a>
          ))}
        </ScrollArea>
      )
    )
    await userEvent.keyboard("{Tab}")
    const scrollbar = host.querySelector<HTMLElement>("[data-orientation=vertical]")!

    assert.strictEqual(document.activeElement?.textContent, "Row 0")
    // Waits out the fade in.
    await vi.waitFor(() => assert.strictEqual(getComputedStyle(scrollbar).opacity, "0.4"))
  })
})
