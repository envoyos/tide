import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { themeBootScript } from "../../src/lib/theme-boot.ts"
import { bindTheme, initializeTheme, type ThemePreference, useTheme } from "../../src/theme.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const root = document.documentElement
const unbinds: Array<() => void> = []

afterEach(async () => {
  await unmountAll()
  for (const unbind of unbinds.splice(0)) unbind()
  localStorage.clear()
  initializeTheme("local")
})

// Renders one theme control and hands back its setter.
const control = async () => {
  let set: ((preference: ThemePreference) => void) | undefined
  const Probe = () => {
    set = useTheme().setPreference
    return null
  }
  await act(async () => mount(document.createElement("div")).render(<Probe />))
  return (preference: ThemePreference) => {
    act(() => set!(preference))
  }
}

describe("theme", () => {
  it("paints the stored theme and accent from the boot script", () => {
    localStorage.setItem("tide-theme", "dark")
    localStorage.setItem("tide-accent", "pink")

    // The script runs inline in <head>, before any module loads.
    new Function(themeBootScript())()

    assert.deepStrictEqual([root.classList.contains("dark"), root.dataset.accent], [true, "pink"])
  })

  it("keeps the cached account theme while the account loads", () => {
    localStorage.setItem("tide-theme", "dark")

    initializeTheme("account")

    assert.isTrue(root.classList.contains("dark"))
  })

  it("caches the account theme for the next load", () => {
    initializeTheme("account")
    unbinds.push(bindTheme("dark", () => {}))

    assert.strictEqual(localStorage.getItem("tide-theme"), "dark")
  })

  it("shows an account choice before the account saves it", async () => {
    const saved: Array<string> = []
    initializeTheme("account")
    unbinds.push(bindTheme("light", (value) => saved.push(value)))
    const choose = await control()

    choose("dark")

    assert.deepStrictEqual([root.classList.contains("dark"), saved], [true, ["dark"]])
  })

  it("reverts an account choice the account refuses", async () => {
    initializeTheme("account")
    unbinds.push(bindTheme("light", () => {
      throw new Error("offline")
    }))
    const choose = await control()

    assert.throws(() => choose("dark"), "offline")
    assert.isFalse(root.classList.contains("dark"))
  })
})
