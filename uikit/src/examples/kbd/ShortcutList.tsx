import { Kbd, KbdGroup } from "@envoyos/tide-ui/kbd"

const SHORTCUTS = [
  { action: "Search", keys: ["⌘", "K"] },
  { action: "New project", keys: ["⌘", "N"] },
  { action: "Assign to me", keys: ["I"] },
  { action: "Move to done", keys: ["⇧", "⌘", "D"] },
  { action: "Go to inbox", keys: ["G", "I"], sequence: true },
  { action: "Close", keys: ["Esc"] }
] as const

export default function ShortcutList() {
  return (
    <ul className="w-full max-w-[360px] overflow-hidden rounded-xl bg-bg shadow-card">
      {SHORTCUTS.map((shortcut) => (
        <li
          key={shortcut.action}
          className="flex h-11 items-center justify-between gap-4 px-4 text-sm font-medium [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
        >
          {shortcut.action}
          <KbdGroup>
            {shortcut.keys.map((key, index) => (
              <span key={key} className="inline-flex items-center gap-1">
                {"sequence" in shortcut && index > 0 ?
                  <span className="text-[12px] font-normal text-fg-subtle">then</span> :
                  null}
                <Kbd>{key}</Kbd>
              </span>
            ))}
          </KbdGroup>
        </li>
      ))}
    </ul>
  )
}
