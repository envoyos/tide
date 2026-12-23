import { useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { GroupedList, GroupedListRow } from "@envoyos/tide-ui/table"
import { BellIcon, GlobeIcon, LanguagesIcon, ShieldCheckIcon } from "lucide-react"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"

const LANGUAGES = ["English", "Deutsch", "Français", "日本語"] as const
const ZONES = ["UTC+1", "UTC", "UTC−5", "UTC+5:30"] as const

const BELL_ICON = <BellIcon aria-hidden="true" className="size-5 text-icon" />
const LANGUAGES_ICON = <LanguagesIcon aria-hidden="true" className="size-5 text-icon" />
const GLOBE_ICON = <GlobeIcon aria-hidden="true" className="size-5 text-icon" />
const SHIELD_CHECK_ICON = <ShieldCheckIcon aria-hidden="true" className="size-5 text-icon" />

const PRESENCE: Record<Member["status"], { readonly label: string; readonly tone: "live" | "paused" | "neutral" }> = {
  online: { label: "Online", tone: "live" },
  away: { label: "Away", tone: "paused" },
  offline: { label: "Offline", tone: "neutral" }
}

const TEAM_ROWS = TEAM.slice(0, 3).map((member) => ({
  username: member.username,
  name: member.name,
  role: member.role,
  media: <Avatar name={member.name} src={avatar(member.username)} size="sm" />,
  presence: (
    <Badge tone={PRESENCE[member.status].tone} size="sm">
      {PRESENCE[member.status].label}
    </Badge>
  )
}))

function nextOf<T>(list: ReadonlyArray<T>, value: T): T {
  return list[(list.indexOf(value) + 1) % list.length] ?? value
}

function Preferences() {
  const [notifications, setNotifications] = useState(true)
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]>("English")
  const [zone, setZone] = useState<(typeof ZONES)[number]>("UTC+1")
  const toggleNotifications = useCallback(() => setNotifications((value) => !value), [])
  const nextLanguage = useCallback(() => setLanguage((value) => nextOf(LANGUAGES, value)), [])
  const nextZone = useCallback(() => setZone((value) => nextOf(ZONES, value)), [])
  return (
    <GroupedList title="Preferences">
      <GroupedListRow
        media={BELL_ICON}
        title="Notifications"
        value={notifications ? "On" : "Off"}
        onPress={toggleNotifications}
      />
      <GroupedListRow media={LANGUAGES_ICON} title="Language" value={language} onPress={nextLanguage} />
      <GroupedListRow media={GLOBE_ICON} title="Time zone" value={zone} onPress={nextZone} />
      <GroupedListRow
        media={SHIELD_CHECK_ICON}
        title="Workspace with a very long name that has to truncate"
        value="northwind-internal-tools-staging"
      />
    </GroupedList>
  )
}

export default function GroupedLists() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-8">
      <Preferences />
      <GroupedList title="Team">
        {TEAM_ROWS.map((row) => (
          <GroupedListRow
            key={row.username}
            media={row.media}
            title={row.name}
            value={row.role}
            trailing={row.presence}
          />
        ))}
      </GroupedList>
    </div>
  )
}
