import { type ComponentType, type ReactNode, useCallback, useId, useState } from "react"

import { AtSignIcon, BellIcon, FlaskConicalIcon, MailIcon, MegaphoneIcon } from "@envoyos/tide-ui/icons"
import { Label } from "@envoyos/tide-ui/label"
import { Switch, type SwitchProps } from "@envoyos/tide-ui/switch"
import { TextMorph } from "torph/react"

interface Row {
  readonly label: string
  readonly description: string
  readonly Icon: ComponentType<{ readonly className?: string }>
  readonly defaultChecked: boolean
  readonly disabled?: boolean
}

const ROWS: ReadonlyArray<Row> = [
  {
    label: "Weekly summary",
    description: "A Monday email with your projects' activity",
    Icon: MailIcon,
    defaultChecked: true
  },
  {
    label: "Mentions and comments",
    description: "When someone replies to you or mentions you",
    Icon: AtSignIcon,
    defaultChecked: true
  },
  {
    label: "Product news",
    description: "New features, about once a month",
    Icon: MegaphoneIcon,
    defaultChecked: false
  },
  {
    label: "Early access features",
    description: "Available on the Team plan",
    Icon: FlaskConicalIcon,
    defaultChecked: false,
    disabled: true
  }
]

// The whole row is a label, so pressing anywhere flips the switch. The ids keep its name to the title and
// read the detail as a description, instead of one long name.
function SettingRow({
  label,
  description,
  Icon,
  ...props
}: SwitchProps & {
  readonly label: string
  readonly description: ReactNode
  readonly Icon: ComponentType<{ readonly className?: string }>
}) {
  const id = useId()
  return (
    <Label className="flex w-full items-center gap-3 px-4 py-3">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-icon" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={`${id}-label`} className="text-[15px] font-medium text-fg">{label}</span>
        <span id={`${id}-description`} className="text-[13px] font-normal text-fg-subtle">{description}</span>
      </span>
      <Switch {...props} aria-labelledby={`${id}-label`} aria-describedby={`${id}-description`} />
    </Label>
  )
}

function PushRow() {
  const [on, setOn] = useState(true)
  const change = useCallback((checked: boolean) => setOn(checked), [])
  return (
    <SettingRow
      label="Push notifications"
      description={
        <TextMorph className={on ? "text-fg-subtle" : "text-warning-fg"}>
          {on ? "On this device and the mobile app" : "Off. You may miss updates."}
        </TextMorph>
      }
      Icon={BellIcon}
      checked={on}
      onCheckedChange={change}
    />
  )
}

export default function InList() {
  return (
    <div className="w-full max-w-[440px] overflow-hidden rounded-lg bg-bg shadow-hairline [&>*+*]:shadow-[inset_0_1px_0_var(--color-hairline)]">
      <PushRow />
      {ROWS.map((row) => (
        <SettingRow
          key={row.label}
          label={row.label}
          description={row.description}
          Icon={row.Icon}
          defaultChecked={row.defaultChecked}
          {...(row.disabled ? { disabled: true } : {})}
        />
      ))}
    </div>
  )
}
