/**
 * An element of tide's in X's page: a closed shadow root with its own React root and atoms.
 * @stability unstable
 * @since 0.0.1
 */
import { RegistryContext, scheduleTask } from "@effect/atom-react/RegistryContext"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { createElement, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { TIDE_HOST } from "../PostDom.ts"
import styles from "./overlay.css?inline"

// Construct one sheet for the tab. The hosts share it, even on a long timeline.
const sheet = new CSSStyleSheet()
sheet.replaceSync(styles)

/**
 * Puts a host in `parent`, before `before` or last. Removing it unmounts what it renders and stops, there and then,
 * everything its atoms still ran.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const hostAt = (parent: Element, before: Element | null = null) => {
  const host = document.createElement("span")
  // The capture skips everything done inside tide's own interface, which it can't see into.
  host.setAttribute(TIDE_HOST, "")
  host.style.cssText = "display:inline-flex; flex:none; align-self:center"
  const shadow = host.attachShadow({ mode: "closed" })
  shadow.adoptedStyleSheets = [sheet]
  const surface = document.createElement("span")
  surface.style.display = "contents"
  shadow.append(surface)
  for (const name of ["click", "pointerdown", "keydown", "keyup"]) {
    host.addEventListener(name, (event) => event.stopPropagation())
  }
  parent.insertBefore(host, before)
  const root = createRoot(surface)
  // The host's own, not the overlay's: disposing it interrupts at once, where unmounting alone waits for a later task.
  const registry = AtomRegistry.make({ scheduleTask })
  const theme = () => {
    const colour = getComputedStyle(document.body).backgroundColor
    const red = Number(colour.match(/\d+/)?.[0] ?? 255)
    const dark = red < 128 && colour !== "rgba(0, 0, 0, 0)"
    surface.className = dark ? "dark" : ""
    surface.style.setProperty("color", "var(--color-fg)")
    if (dark && red > 0) surface.style.setProperty("--color-bg", colour)
    else surface.style.removeProperty("--color-bg")
  }
  theme()
  return {
    host,
    root: {
      render: (node: ReactNode) => root.render(createElement(RegistryContext.Provider, { value: registry }, node))
    },
    theme,
    remove: () => {
      root.unmount()
      registry.dispose()
      host.remove()
    }
  }
}
