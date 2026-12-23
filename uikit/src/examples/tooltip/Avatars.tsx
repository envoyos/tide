import { Avatar } from "@envoyos/tide-ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"

import { avatar, TEAM } from "../../docs/samples/team.ts"

export default function Avatars() {
  return (
    <div className="flex -space-x-2">
      {TEAM.slice(0, 4).map((member) => (
        <Tooltip key={member.username}>
          <TooltipTrigger className="rounded-full ring-2 ring-bg focus-ring" aria-label={member.name}>
            <Avatar name={member.name} src={avatar(member.username)} />
          </TooltipTrigger>
          <TooltipContent>{member.name}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
