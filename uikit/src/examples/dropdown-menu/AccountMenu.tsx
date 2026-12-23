import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { toast } from "@envoyos/tide-ui/toast"
import { CreditCardIcon, KeyboardIcon, LogOutIcon, SettingsIcon, UserIcon } from "lucide-react"

import { avatar } from "../../docs/samples/team.ts"

const SETTINGS = <SettingsIcon aria-hidden="true" />
const USER = <UserIcon aria-hidden="true" />
const CARD = <CreditCardIcon aria-hidden="true" />
const KEYBOARD = <KeyboardIcon aria-hidden="true" />
const LOG_OUT = <LogOutIcon aria-hidden="true" />

const ME = { name: "Guillermo Rauch", username: "rauchg", email: "guillermo@example.com" } as const

const ACCOUNT_ACTIONS: Record<string, string> = {
  profile: "Opened your profile",
  billing: "Opened billing",
  settings: "Opened settings",
  shortcuts: "Opened keyboard shortcuts",
  signout: "Signed out"
}

const runAccount = (value: string) => toast(ACCOUNT_ACTIONS[value] ?? value)

export default function AccountMenu() {
  return (
    <DropdownMenu onAction={runAccount}>
      <DropdownMenuTrigger bare className="rounded-full" aria-label="Account">
        <Avatar name={ME.name} src={avatar(ME.username)} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[260px]">
        <div className="flex items-center gap-3 px-2.5 py-2">
          <Avatar name={ME.name} src={avatar(ME.username)} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{ME.name}</span>
            <span className="truncate text-[13px] text-fg-muted">{ME.email}</span>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem value="profile" icon={USER} shortcut="mod+shift+p">
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem value="billing" icon={CARD}>
          Billing
          <Badge size="sm" tone="accent" className="ms-auto">
            Team
          </Badge>
        </DropdownMenuItem>
        <DropdownMenuItem value="settings" icon={SETTINGS} shortcut="mod+,">
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem value="shortcuts" icon={KEYBOARD} shortcut="?">
          Keyboard shortcuts
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem value="signout" icon={LOG_OUT}>
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
