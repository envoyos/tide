/**
 * Settings, Appearance: theme, accent colour, time zone and clock.
 * @stability unstable
 * @since 0.0.1
 */
import { usePreference } from "@envoyos/react/Preferences"
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { type Clock, DEFAULT_CLOCK } from "@envoyos/tide-domain/time/Clock"
import { ChoiceSelect } from "@envoyos/tide-ui/choice-select"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger
} from "@envoyos/tide-ui/combobox"
import { zoneName } from "@envoyos/tide-ui/format"
import { ClockIcon, GlobeIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { useCallback, useMemo } from "react"

import { settingsAtom } from "../../../atoms/settings.ts"
import { browserZone } from "../../../lib/browserZone.ts"
import { Appearance } from "../components/Appearance.tsx"
import { Loaded } from "../components/Loaded.tsx"
import { useSettingsChange } from "../hooks/useSettingsChange.ts"
import { SAMPLE_SETTINGS } from "../model/sampleSettings.ts"
import { zoneOptions } from "../model/timeZones.ts"

const ZONE = <GlobeIcon />
const CLOCK = <ClockIcon />
const CLOCKS: ReadonlyArray<readonly [Clock, string]> = [["h23", "24-hour (21:30)"], ["h12", "12-hour (9:30 PM)"]]

/**
 * How tide reads time and looks: the time zone your days count in, the clock times are written on, and the theme.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function GeneralScreen() {
  return (
    <>
      <Appearance />
      <SettingsSection title="Time">
        <Loaded atom={settingsAtom} sample={SAMPLE_SETTINGS} what="your time zone">{renderZone}</Loaded>
        <ClockRow />
      </SettingsSection>
    </>
  )
}

function renderZone(saved: Settings) {
  return <ZoneRow saved={saved} />
}

function ClockRow() {
  const [stored, setClock] = usePreference("clock", DEFAULT_CLOCK)
  const clock: Clock = stored === "h12" ? "h12" : "h23"

  return (
    <SettingsRow icon={CLOCK} title="Clock">
      <ChoiceSelect label="Clock" value={clock} choices={CLOCKS} onChange={setClock} />
    </SettingsRow>
  )
}

function ZoneRow({ saved }: { readonly saved: Settings }) {
  const { settings, change } = useSettingsChange(saved)
  const zones = useMemo(() => zoneOptions(), [])
  const browser = useMemo(() => browserZone(), [])
  const labelOf = useCallback((zone: unknown) => typeof zone === "string" ? zoneName(zone) : "", [])

  const pick = useCallback((zone: unknown) => {
    if (typeof zone !== "string" || zone === settings.timeZone) return Promise.resolve()

    return change({ timeZone: zone }).then((saved) => {
      if (saved) toast.success({ title: `Your days now count in ${zoneName(zone)}` })
    })
  }, [change, settings.timeZone])

  const useBrowser = useCallback(() => void pick(browser), [browser, pick])

  return (
    <SettingsRow
      icon={ZONE}
      title="Time zone"
      description={browser === settings.timeZone ?
        undefined :
        (
          <>
            This browser is in {zoneName(browser)}.{" "}
            <button
              type="button"
              className="rounded-sm font-medium text-fg underline underline-offset-2 focus-ring"
              onClick={useBrowser}
            >
              Use it
            </button>
          </>
        )}
    >
      <div className="w-44 sm:w-52">
        <Combobox value={settings.timeZone} onValueChange={pick} itemToLabel={labelOf} autoHighlight>
          <ComboboxField size="sm">
            <ComboboxInput aria-label="Time zone" placeholder="Search for a city" />
            <ComboboxTrigger />
          </ComboboxField>
          <ComboboxContent>
            <ComboboxEmpty>No zone by that name</ComboboxEmpty>
            <ComboboxList>
              {zones.map((zone) => (
                <ComboboxItem key={zone.value} value={zone.value} label={zone.label}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate">{zone.label}</span>
                    <span className="shrink-0 text-[12px] text-fg-muted tabular">{zone.offset}</span>
                  </span>
                </ComboboxItem>
              ))}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
    </SettingsRow>
  )
}
