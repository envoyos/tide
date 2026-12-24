import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { type ThemePreference, useTheme } from "@envoyos/tide-ui/theme"
import { useNavigate } from "@tanstack/react-router"
import { MonitorIcon, MoonIcon, SettingsIcon, SunIcon, SunMoonIcon, UserCogIcon } from "lucide-react"
import { type ReactNode, useCallback, useState } from "react"
import { accountUrl } from "../../../lib/api/origins.ts"
import { type MenuHandoff, standInFocused } from "./MenuStandIn.tsx"

const NAMES: Readonly<Record<ThemePreference, string>> = { system: "Match system", light: "Light", dark: "Dark" }
const SETTINGS = <SettingsIcon />
const SUN_MOON = <SunMoonIcon />
const MONITOR = <MonitorIcon />
const SUN = <SunIcon />
const MOON = <MoonIcon />
const MANAGE_ACCOUNT = <UserCogIcon />

/** Settings, appearance and the account, behind the person's trigger at the foot of the sidebar. */
export function PersonMenuContent({ onNavigate, label, triggerClassName, children, ...handoff }: MenuHandoff & {
  readonly onNavigate: (() => void) | undefined
  readonly label: string
  readonly triggerClassName: string
  readonly children: ReactNode
}) {
  const { preference, setPreference } = useTheme()
  const navigate = useNavigate()
  const [focus] = useState(() => standInFocused(handoff))

  const settings = useCallback(() => {
    onNavigate?.()
    void navigate({ to: "/settings" })
  }, [navigate, onNavigate])
  const change = useCallback((value: unknown) => {
    if (value === "system" || value === "light" || value === "dark") setPreference(value)
  }, [setPreference])

  return (
    <DropdownMenu defaultOpen={handoff.pressed}>
      <DropdownMenuTrigger
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        autoFocus={focus}
        className={triggerClassName}
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[240px]">
        <DropdownMenuGroup>
          <DropdownMenuItem icon={SETTINGS} onSelect={settings}>Settings</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger icon={SUN_MOON}>
              Appearance
              <span className="ms-auto font-normal text-fg-subtle">
                {NAMES[preference]}
              </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-[200px]">
              <DropdownMenuRadioGroup value={preference} onValueChange={change}>
                <DropdownMenuRadioItem value="system" icon={MONITOR}>Match system</DropdownMenuRadioItem>
                <DropdownMenuSeparator />
                <DropdownMenuRadioItem value="light" icon={SUN}>Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark" icon={MOON}>Dark</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={MANAGE_ACCOUNT} onSelect={() => location.assign(accountUrl)}>
          Manage account
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
