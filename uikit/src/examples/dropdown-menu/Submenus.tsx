import { useCallback, useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { EllipsisIcon, MonitorIcon, MoonIcon, SettingsIcon, SunIcon, SunMoonIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const SUN = <SunIcon aria-hidden="true" />
const MOON = <MoonIcon aria-hidden="true" />
const MONITOR = <MonitorIcon aria-hidden="true" />
const SUN_MOON = <SunMoonIcon aria-hidden="true" />
const SETTINGS = <SettingsIcon aria-hidden="true" />

const APPEARANCE = { system: "System", light: "Light", dark: "Dark" } as const

type Appearance = keyof typeof APPEARANCE

const isAppearance = (value: string | null): value is Appearance =>
  value === "system" || value === "light" || value === "dark"

const openSettings = () => toast("Opened settings")

export default function Submenus() {
  const [appearance, setAppearance] = useState<Appearance>("system")
  const change = useCallback((value: string | null) => {
    if (isAppearance(value)) {
      setAppearance(value)
    }
  }, [])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger size="icon" variant="secondary" shape="pill" aria-label="More">
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[240px]">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger icon={SUN_MOON}>
            Appearance
            <span className="ms-auto font-normal text-fg-subtle">{APPEARANCE[appearance]}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-[200px]">
            <DropdownMenuRadioGroup value={appearance} onValueChange={change}>
              <DropdownMenuRadioItem value="system" icon={MONITOR}>
                System
              </DropdownMenuRadioItem>
              <DropdownMenuSeparator />
              <DropdownMenuRadioItem value="light" icon={SUN}>
                Light
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark" icon={MOON}>
                Dark
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={SETTINGS} shortcut="mod+," onSelect={openSettings}>
          Settings
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
