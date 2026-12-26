/**
 * Mounts the god mode panel in a React root of its own, outside the app's.
 * @stability unstable
 * @since 0.0.1
 */
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { Panel } from "./Panel.tsx"
import type { Page } from "./sections/PagesSection.tsx"

/**
 * Mounts the panel, linking to the app's `settings` pages, in a host element of its own at the end of the page. A second call does nothing.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export const mountPanel = (settings: ReadonlyArray<Page>) => {
  if (document.getElementById("tide-preview-panel") !== null) return

  const host = document.createElement("div")
  host.id = "tide-preview-panel"
  document.body.append(host)

  createRoot(host).render(
    <StrictMode>
      <Panel settings={settings} />
    </StrictMode>
  )
}
