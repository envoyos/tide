import { useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import {
  Timeline,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle
} from "@envoyos/tide-ui/timeline"
import {
  ChevronDownIcon,
  GitPullRequestIcon,
  type LucideIcon,
  MessageCircleIcon,
  PauseIcon,
  RocketIcon,
  UserPlusIcon
} from "lucide-react"

import { avatar, type Member, teamMember } from "../../docs/samples/team.ts"

interface ActivityEvent {
  readonly title: string
  readonly time: string
  readonly date: string
  readonly detail: string
  readonly tone: "accent" | "warning" | "valid" | "neutral"
  readonly Icon: LucideIcon
  readonly actor: Member
}

const LEE = teamMember("leerob")
const GUILLERMO = teamMember("rauchg")
const DAN = teamMember("gaearon")
const EMIL = teamMember("emilkowalski")
const TANNER = teamMember("tannerlinsley")
const SHADCN = teamMember("shadcn")

const RECENT: ReadonlyArray<ActivityEvent> = [
  {
    title: `${LEE.name} commented`,
    time: "2m",
    date: "2026-12-07T14:30",
    detail: "On the onboarding rewrite, 3 new comments",
    tone: "accent",
    Icon: MessageCircleIcon,
    actor: LEE
  },
  {
    title: "Billing project paused",
    time: "1h",
    date: "2026-12-07T13:32",
    detail: "No new invoices will be created. Open invoices stay as they are.",
    tone: "warning",
    Icon: PauseIcon,
    actor: GUILLERMO
  },
  {
    title: "Pull request merged",
    time: "1d",
    date: "2026-12-06T10:02",
    detail: `${DAN.name} merged the typed retries change into main.`,
    tone: "accent",
    Icon: GitPullRequestIcon,
    actor: DAN
  },
  {
    title: "Version 2.4 released",
    time: "3d",
    date: "2026-12-04T09:15",
    detail: "Shipped to all workspaces, the biggest release this quarter.",
    tone: "valid",
    Icon: RocketIcon,
    actor: GUILLERMO
  }
]

const OLDER: ReadonlyArray<ActivityEvent> = [
  {
    title: `${EMIL.name} joined`,
    time: "5d",
    date: "2026-12-02T16:40",
    detail: `Invited by ${SHADCN.name} to the Design system project.`,
    tone: "neutral",
    Icon: UserPlusIcon,
    actor: EMIL
  },
  {
    title: "Pull request opened",
    time: "6d",
    date: "2026-12-01T11:05",
    detail: `${TANNER.name} proposed virtual rows for the invoices table.`,
    tone: "accent",
    Icon: GitPullRequestIcon,
    actor: TANNER
  }
]

export default function Activity() {
  const [events, setEvents] = useState(RECENT)
  const older = events.length > RECENT.length
  const loadOlder = useCallback(() => setEvents([...RECENT, ...OLDER]), [])
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-5">
      <Timeline aria-label="Activity">
        {events.map(({ title, time, date, detail, tone, Icon, actor }) => (
          <TimelineItem key={title}>
            <TimelineMarker tone={tone}>
              <Icon aria-hidden="true" strokeWidth={2.4} />
            </TimelineMarker>
            <TimelineConnector />
            <TimelineTitle>{title}</TimelineTitle>
            <TimelineTime dateTime={date}>{time}</TimelineTime>
            <TimelineDescription>
              <span className="flex items-start gap-2">
                <Avatar name={actor.name} src={avatar(actor.username)} size="xs" className="mt-0.5" />
                {detail}
              </span>
            </TimelineDescription>
          </TimelineItem>
        ))}
      </Timeline>
      <Button variant="secondary" onClick={loadOlder} disabled={older} className="self-start">
        <ChevronDownIcon aria-hidden="true" />
        {older ? "No older activity" : "Load older"}
      </Button>
    </div>
  )
}
