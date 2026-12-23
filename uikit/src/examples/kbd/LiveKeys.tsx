import { type KeyboardEvent, useCallback, useState } from "react"

import { Kbd, KbdGroup } from "@envoyos/tide-ui/kbd"

const MODIFIERS = { Meta: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" } as const

const KEY_NAMES: Record<string, string> = {
  " ": "Space",
  Enter: "↵",
  Escape: "Esc",
  Backspace: "⌫",
  Tab: "⇥",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→"
}

export default function LiveKeys() {
  const [keys, setKeys] = useState<ReadonlyArray<string>>([])
  const press = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Tab") {
      return
    }
    event.preventDefault()
    const held = (Object.keys(MODIFIERS) as ReadonlyArray<keyof typeof MODIFIERS>)
      .filter((modifier) => event.getModifierState(modifier))
      .map((modifier) => MODIFIERS[modifier])
    const key = event.key in MODIFIERS ?
      [] :
      [KEY_NAMES[event.key] ?? (event.key.length === 1 ? event.key.toUpperCase() : event.key)]
    setKeys([...held, ...key])
  }, [])

  return (
    <button
      type="button"
      aria-label="Press a key combination"
      onKeyDown={press}
      className="flex h-28 w-full max-w-[360px] flex-col items-center justify-center gap-3 rounded-xl bg-bg-2 shadow-hairline outline-none focus-ring"
    >
      {keys.length === 0 ?
        <span className="text-sm text-fg-muted">Click here, then press any keys</span> :
        (
          <KbdGroup aria-live="polite">
            {keys.map((key) => (
              <Kbd key={key} size="lg">
                {key}
              </Kbd>
            ))}
          </KbdGroup>
        )}
    </button>
  )
}
