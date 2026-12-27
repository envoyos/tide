import { useCallback, useId, useState } from "react"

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
import { SettingsIcon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { Switch } from "@envoyos/tide-ui/switch"
import { toast } from "@envoyos/tide-ui/toast"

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
          <ItemGroup>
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
          </ItemGroup>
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
  const hintId = useId()
  const change = useCallback((checked: boolean) => onToggle(setting, checked), [onToggle, setting])
  return (
    <Item
      title={label}
      description={<span id={hintId}>{hint}</span>}
      actions={<Switch checked={on} onCheckedChange={change} aria-label={label} aria-describedby={hintId} />}
    />
  )
}
