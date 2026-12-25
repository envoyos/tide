import { useAtom } from "@effect/atom-react/Hooks"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"
import { useCallback } from "react"
import type { OverlaySettings } from "../../platform/Settings.ts"
import { changeSettingsAtom } from "../atoms.ts"
import { Problem } from "../Problem.tsx"

const PARTS = { on: "tide in X", dots: "Dots", ask: "Ask", check: "Check", badges: "Badges" } as const

/** What tide shows inside X, piece by piece; all off while offline. */
export function OverlaySwitches({ overlay, offline }: {
  readonly overlay: OverlaySettings
  readonly offline: boolean
}) {
  const [changed, setSettings] = useAtom(changeSettingsAtom("overlay"))
  const change = useCallback(
    (name: keyof OverlaySettings, on: boolean) => setSettings({ overlay: { [name]: on } }),
    [setSettings]
  )

  return (
    <section aria-label="tide in X" className="flex flex-wrap gap-x-3 gap-y-2">
      {(Object.keys(PARTS) as Array<keyof OverlaySettings>).map((name) => (
        <OverlaySwitch
          key={name}
          name={name}
          checked={!offline && overlay.on && overlay[name]}
          disabled={offline || (name !== "on" && !overlay.on)}
          onChange={change}
        />
      ))}
      <Problem title="That change wasn't saved" result={changed} />
    </section>
  )
}

function OverlaySwitch({ name, checked, disabled, onChange }: {
  readonly name: keyof OverlaySettings
  readonly checked: boolean
  readonly disabled: boolean
  readonly onChange: (name: keyof OverlaySettings, on: boolean) => void
}) {
  const change = useCallback((on: boolean) => onChange(name, on), [onChange, name])
  return (
    <Label className={name === "on" ? "w-full text-sm font-semibold" : "text-[13px]"}>
      <Switch size="sm" disabled={disabled} checked={checked} onCheckedChange={change} />
      {PARTS[name]}
    </Label>
  )
}
