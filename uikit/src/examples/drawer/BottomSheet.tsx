import { useCallback, useState } from "react"

import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from "@envoyos/tide-ui/drawer"
import { Switch } from "@envoyos/tide-ui/switch"
import { toast } from "@envoyos/tide-ui/toast"
import { SettingsIcon } from "lucide-react"

type Setting = "notifications" | "archive" | "sync"

const SETTINGS: ReadonlyArray<{ readonly key: Setting; readonly label: string; readonly hint: string }> = [
  { key: "notifications", label: "Daily summary", hint: "An email at 9:00 each morning" },
  { key: "archive", label: "Auto archive", hint: "Closed tasks after 90 days" },
  { key: "sync", label: "Sync", hint: "Mirror changes to GitHub" }
]

const STARTING: Record<Setting, boolean> = { notifications: true, archive: false, sync: true }

export default function BottomSheet() {
  const [settings, setSettings] = useState(STARTING)
  const toggle = useCallback((key: Setting, on: boolean) => setSettings((current) => ({ ...current, [key]: on })), [])
  const done = useCallback(() => {
    const on = SETTINGS.filter((setting) => settings[setting.key]).length
    toast.success("Settings saved", { description: `${on} of ${SETTINGS.length} turned on for Website.` })
  }, [settings])
  return (
    <Drawer>
      <DrawerTrigger>
        <SettingsIcon aria-hidden="true" />
        Settings
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="text-center">
          <DrawerTitle>Website settings</DrawerTitle>
          <DrawerDescription>Changes apply to everyone on the project.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <ul className="overflow-hidden rounded-xl shadow-hairline">
            {SETTINGS.map((setting) => (
              <SettingRow
                key={setting.key}
                setting={setting.key}
                label={setting.label}
                hint={setting.hint}
                on={settings[setting.key]}
                onToggle={toggle}
              />
            ))}
          </ul>
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose variant="primary" action={done}>Done</DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function SettingRow({
  setting,
  label,
  hint,
  on,
  onToggle
}: {
  readonly setting: Setting
  readonly label: string
  readonly hint: string
  readonly on: boolean
  readonly onToggle: (key: Setting, on: boolean) => void
}) {
  const change = useCallback((checked: boolean) => onToggle(setting, checked), [onToggle, setting])
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-2.5 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-fg-muted">{hint}</span>
      </div>
      <Switch checked={on} onCheckedChange={change} aria-label={label} />
    </li>
  )
}
