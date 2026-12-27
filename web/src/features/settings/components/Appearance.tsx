/**
 * The appearance controls: accent colour and theme, kept as display preferences across devices.
 * @stability unstable
 * @since 0.0.1
 */
import { usePreference } from "@envoyos/react/Preferences"
import { Accent } from "@envoyos/tide-domain/users/Preferences"
import { PaletteIcon, SunMoonIcon } from "@envoyos/tide-ui/icons"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { useTheme } from "@envoyos/tide-ui/theme"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { type ChangeEvent, useCallback } from "react"

const colors = Accent.literals
const themes = [["light", "Light"], ["dark", "Dark"], ["system", "System"]] as const
const THEME = <SunMoonIcon />
const ACCENT = <PaletteIcon />

/**
 * Shows the theme and accent colour pickers. Each choice saves at once as a display preference and applies to all the
 * owner's accounts and devices.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Appearance() {
  const { preference, setPreference } = useTheme()
  const [accent, setAccent] = usePreference("accent", "blue")
  const chooseAccent = useCallback((event: ChangeEvent<HTMLInputElement>) => setAccent(event.currentTarget.value), [
    setAccent
  ])
  const chooseTheme = useCallback((value: unknown) => {
    if (value === "light" || value === "dark" || value === "system") setPreference(value)
  }, [setPreference])

  return (
    <SettingsSection title="Look">
      <SettingsRow icon={THEME} title="Theme">
        <SegmentedControl aria-label="Theme" size="sm" value={preference} onValueChange={chooseTheme}>
          {themes.map(([value, label]) => (
            <SegmentedControlItem key={value} value={value}>{label}</SegmentedControlItem>
          ))}
        </SegmentedControl>
      </SettingsRow>
      <SettingsRow icon={ACCENT} title="Accent color" stack>
        <fieldset className="flex min-w-0 flex-wrap gap-1 sm:-me-2">
          <legend className="sr-only">Accent color</legend>
          {colors.map((color) => (
            <label key={color} className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-hover">
              <input
                type="radio"
                name="accent"
                aria-label={color}
                checked={accent === color}
                value={color}
                onChange={chooseAccent}
                className="peer sr-only"
              />
              <span
                data-swatch={color}
                className="size-5 rounded-full bg-(--swatch) peer-checked:outline-2 peer-checked:outline-offset-3 peer-checked:outline-(--swatch) peer-focus-visible:ring-2 peer-focus-visible:ring-fg"
              />
            </label>
          ))}
        </fieldset>
      </SettingsRow>
    </SettingsSection>
  )
}
