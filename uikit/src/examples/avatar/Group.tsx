import { Avatar, AvatarGroup } from "@envoyos/tide-ui/avatar"

import { avatar, TEAM, teamMember } from "../../docs/samples/team.ts"

const EDITORS = TEAM.slice(0, 7)
const DEV = teamMember("dev_malhotra")

export default function Group() {
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-3">
        <AvatarGroup max={4}>
          {EDITORS.map((member) => <Avatar key={member.username} name={member.name} src={avatar(member.username)} />)}
        </AvatarGroup>
        <span className="text-sm text-fg-muted">{EDITORS.length} people are editing this week</span>
      </div>
      <AvatarGroup max={4}>
        <Avatar name={DEV.name} src={avatar(DEV.username)} />
      </AvatarGroup>
    </div>
  )
}
