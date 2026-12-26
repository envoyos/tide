// The app's screens over the heavy preview, mounted as the app mounts them, with the preview's network switches.
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router"
import { act } from "react"
import { page } from "vitest/browser"

import { openSession } from "../../../src/lib/session/session.ts"
import { NETWORK_AREAS } from "../../../src/preview/network.ts"
import { previewStore } from "../../../src/preview/store.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { getRouter } from "../../../src/router.tsx"
import { mount, unmountAll } from "../mount.ts"

/** Takes the screen down and turns the preview's switches back, so the next test starts from a working world. */
export const reset = async () => {
  await unmountAll()
  const store = previewStore()
  for (const area of NETWORK_AREAS) store.setNetwork(area.id, "normal")
  for (const key of ["draftingOff", "modelsOff", "outOfBudget"] as const) store.set(key, false)
  await page.viewport(1440, 900)
}

// A grant revision of its own for each screen, so none reuses another's reads.
let opened = 0

/** Mounts the app at `path`. */
export const open = async (path: string) => {
  const session = openSession({
    installation: "preview",
    actor: "preview",
    csrf: "preview",
    revision: `states-${opened++}`
  })
  const router = getRouter(session, createMemoryHistory({ initialEntries: [path] }))
  await act(async () =>
    mount(document.createElement("div")).render(
      <session.Boundary denied={null}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </session.Boundary>
    )
  )
}

/** Fails or hangs every area but the session and the live stream: the screen's own data. */
export const everyArea = (mode: "error" | "loading") => {
  const store = previewStore()
  for (const area of NETWORK_AREAS) if (area.id !== "session" && area.id !== "live") store.setNetwork(area.id, mode)
}
