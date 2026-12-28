import { useCallback, useState } from "react"

import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@envoyos/tide-ui/accordion"
import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { BellIcon, CreditCardIcon, LaptopIcon, ShieldCheckIcon, SmartphoneIcon, UserIcon } from "@envoyos/tide-ui/icons"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const GABRIEL = teamMember("gabe_stone")

const SESSIONS = [
  { id: "mac", device: "MacBook Pro", where: "Berlin, this device", Icon: LaptopIcon, current: true },
  { id: "phone", device: "iPhone 16", where: "Berlin, 2 hours ago", Icon: SmartphoneIcon, current: false },
  { id: "pc", device: "Windows PC", where: "Lisbon, 3 days ago", Icon: LaptopIcon, current: false }
] as const

const editProfile = () => toast("Profile editor opened")

function SettingRow({
  id,
  title,
  detail,
  defaultChecked
}: {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly defaultChecked: boolean
}) {
  const [checked, setChecked] = useState(defaultChecked)
  const change = useCallback(
    (next: boolean) => {
      setChecked(next)
      toast(next ? `${title} on` : `${title} off`)
    },
    [title]
  )
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <Label htmlFor={id} className="flex flex-col items-start gap-0.5">
        <span className="font-medium text-fg">{title}</span>
        <span className="text-sm font-normal text-fg-muted">{detail}</span>
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={change} />
    </div>
  )
}

function Sessions() {
  const [sessions, setSessions] = useState<ReadonlyArray<(typeof SESSIONS)[number]>>(SESSIONS)
  const signOutOthers = useCallback(() => {
    setSessions((current) => current.filter((session) => session.current))
    toast.success("Signed out of other devices")
  }, [])
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-field text-icon-strong">
              <session.Icon aria-hidden="true" className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium text-fg">{session.device}</span>
              <span className="text-sm">{session.where}</span>
            </span>
            {session.current ? <Badge tone="live">This device</Badge> : null}
          </li>
        ))}
      </ul>
      <Button variant="secondary" onClick={signOutOthers} disabled={sessions.length === 1} className="self-start">
        Sign out other devices
      </Button>
    </div>
  )
}

export default function Grouped() {
  return (
    <Accordion variant="grouped" multiple className="max-w-[440px]">
      <AccordionItem value="profile">
        <AccordionTrigger>
          <span className="flex items-center gap-3">
            <UserIcon aria-hidden="true" className="size-4 text-icon" />
            Profile
          </span>
        </AccordionTrigger>
        <AccordionPanel>
          <div className="flex items-center gap-3">
            <Avatar name={GABRIEL.name} src={avatar(GABRIEL.username)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium text-fg">{GABRIEL.name}</span>
              <span className="truncate text-sm">{GABRIEL.email}</span>
            </span>
            <Button variant="secondary" onClick={editProfile}>
              Edit
            </Button>
          </div>
        </AccordionPanel>
      </AccordionItem>
      <AccordionItem value="notifications">
        <AccordionTrigger>
          <span className="flex items-center gap-3">
            <BellIcon aria-hidden="true" className="size-4 text-icon" />
            Notifications
          </span>
        </AccordionTrigger>
        <AccordionPanel>
          <SettingRow id="mentions" title="Mentions" detail="Email me when someone mentions me" defaultChecked />
          <SettingRow id="summary" title="Weekly summary" detail="Every Monday at 9:00" defaultChecked={false} />
        </AccordionPanel>
      </AccordionItem>
      <AccordionItem value="security">
        <AccordionTrigger>
          <span className="flex items-center gap-3">
            <ShieldCheckIcon aria-hidden="true" className="size-4 text-icon" />
            Security
          </span>
        </AccordionTrigger>
        <AccordionPanel>
          <Sessions />
        </AccordionPanel>
      </AccordionItem>
      <AccordionItem value="billing" disabled>
        <AccordionTrigger>
          <span className="flex items-center gap-3">
            <CreditCardIcon aria-hidden="true" className="size-4 text-icon" />
            Billing, available on the Team plan
          </span>
        </AccordionTrigger>
        <AccordionPanel>Invoices, payment methods and usage.</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
