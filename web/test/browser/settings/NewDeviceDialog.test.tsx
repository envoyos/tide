import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act, useState } from "react"
import { page, userEvent } from "vitest/browser"

import { NewDeviceDialog } from "../../../src/features/settings/components/NewDeviceDialog.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

// The device just made, as the server sends it.
const made = {
  device: {
    id: "device_01jf8zq3m27ab8c4d5e6f7g8ha",
    userId: "user_01jf8zq3m27ab8c4d5e6f7g8hb",
    name: "Laptop",
    scopes: ["read", "write"],
    createdAt: "2026-12-14T12:00:00.000Z",
    lastUsedAt: null,
    revokedAt: null
  },
  token: "tide_secret_token"
}

function Devices() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>New device</button>
      <NewDeviceDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

describe("NewDeviceDialog", () => {
  it("Escape while the token is being made: the token still shows, and never again after", async () => {
    await serve("/tide/devices", { status: 200, body: made, delay: 300 })
    const registry = AtomRegistry.make()
    registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
    await act(async () =>
      mount(document.createElement("div")).render(
        <RegistryContext.Provider value={registry}>
          <Devices />
        </RegistryContext.Provider>
      )
    )

    await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Laptop")
    await userEvent.click(page.getByRole("button", { name: "Make the token" }))
    await userEvent.keyboard("{Escape}")

    await expect.element(page.getByRole("heading", { name: "Laptop is ready" })).toBeVisible()
    await userEvent.click(page.getByRole("button", { name: "Done" }))
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()

    await userEvent.click(page.getByRole("button", { name: "New device" }))
    await expect.element(page.getByRole("heading", { name: "New device" })).toBeVisible()
    await expect.element(page.getByText("tide_secret_token")).not.toBeInTheDocument()
  })
})
