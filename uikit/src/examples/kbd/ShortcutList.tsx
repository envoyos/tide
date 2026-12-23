import { Item, ItemGroup } from "@envoyos/tide-ui/item"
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
    <ItemGroup role="list" className="w-full max-w-[360px]">
      {SHORTCUTS.map((shortcut) => (
        <Item
          key={shortcut.action}
          role="listitem"
          size="sm"
          title={shortcut.action}
          actions={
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
          }
        />
      ))}
    </ItemGroup>
  )
}
