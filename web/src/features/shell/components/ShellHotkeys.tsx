import { useHotkey } from "@tanstack/react-hotkeys"

import { PALETTE_HOTKEY } from "../model/navigation.ts"

/** Mod+K toggles the command palette, even while typing; `/` opens it unless a table has its own search. */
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
