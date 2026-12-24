/**
 * The shell's keyboard shortcuts for the command palette.
 * @stability unstable
 * @since 0.0.1
 */
import { useHotkey } from "@tanstack/react-hotkeys"

import { PALETTE_HOTKEY } from "../model/navigation.ts"

/**
 * Binds Mod+K to toggle the command palette, even while typing, and `/` to open it unless a table on the page has its
 * own search. `/` is off while the palette is open. Renders nothing.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ShellHotkeys({ searching, onToggle, onSearch }: {
  readonly searching: boolean
  readonly onToggle: () => void
  readonly onSearch: () => void
}) {
  useHotkey(PALETTE_HOTKEY, onToggle)
  useHotkey("/", () => {
    if (!document.querySelector("[data-table-search]")) onSearch()
  }, { enabled: !searching, conflictBehavior: "allow" })

  return null
}
