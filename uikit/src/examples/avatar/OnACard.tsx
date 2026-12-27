import { useCallback, useMemo, useState } from "react"

import { Avatar, AvatarGroup } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { Card } from "@envoyos/tide-ui/card"
import { CalendarIcon, CheckIcon, PlusIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM, teamMember } from "../../docs/samples/team.ts"

const GABRIEL = teamMember("gabe_stone")
const REVIEWERS = TEAM.slice(2, 7).filter((person) => person !== GABRIEL)

export default function OnACard() {
  const [joined, setJoined] = useState(false)
  const people = useMemo(() => (joined ? [GABRIEL, ...REVIEWERS] : REVIEWERS), [joined])
  const toggle = useCallback(() => {
    if (joined) {
      toast("You left the design review")
    } else {
      toast.success("You joined the design review", { description: "Thursday at 14:00, added to your calendar." })
    }
    setJoined(!joined)
  }, [joined])
  return (
    <Card className="w-full max-w-[400px] gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-semibold">Design review</span>
          <span className="flex items-center gap-1.5 text-sm text-fg-muted">
            <CalendarIcon aria-hidden="true" className="size-4 text-icon" />
            Thursday, 14:00 to 15:00
          </span>
        </div>
        <Badge tone="accent">Weekly</Badge>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AvatarGroup max={4}>
            {people.map((member) => <Avatar key={member.username} name={member.name} src={avatar(member.username)} />)}
          </AvatarGroup>
          <span className="text-sm text-fg-muted tabular">{people.length} going</span>
        </div>
        <Button variant={joined ? "secondary" : "primary"} onClick={toggle}>
          {joined ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
          {joined ? "Going" : "Join"}
        </Button>
      </div>
    </Card>
  )
}
