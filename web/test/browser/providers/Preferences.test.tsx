import { afterEach, describe, expect, it } from "@effect/vitest"

import { openSession } from "../../../src/lib/session/session.ts"
import { install } from "../../../src/preview/install.ts"
import { previewStore } from "../../../src/preview/store.ts"
import { setPreference } from "../../../src/preview/world/setup.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { mount, unmountAll } from "../mount.ts"

const root = document.documentElement

afterEach(async () => {
  await unmountAll()
  localStorage.clear()
  delete root.dataset.accent
})

describe("Preferences", () => {
  it("keeps the painted accent until the account's is read, then caches that for the next load", async () => {
    install("heavy")
    previewStore().act(setPreference("accent", JSON.stringify("green")))
    // As the boot script leaves the page for someone whose last visit was pink.
    localStorage.setItem("tide-accent", "pink")
    root.dataset.accent = "pink"
    const painted: Array<string | undefined> = []
    const watcher = new MutationObserver(() => painted.push(root.dataset.accent))
    watcher.observe(root, { attributeFilter: ["data-accent"] })

    const { Boundary } = openSession({ installation: "preview", actor: "preview", csrf: "preview", revision: "heavy" })
    mount(document.createElement("div")).render(
      <Boundary denied={null}>
        <Preferences>{null}</Preferences>
      </Boundary>
    )

    await expect.poll(() => root.dataset.accent).toBe("green")
    watcher.disconnect()
    expect(painted).toEqual(["green"])
    expect(localStorage.getItem("tide-accent")).toBe("green")
  })
})
