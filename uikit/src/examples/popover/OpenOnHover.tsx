import { Avatar } from "@envoyos/tide-ui/avatar"
import { MessageSquareIcon } from "@envoyos/tide-ui/icons"
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger
} from "@envoyos/tide-ui/popover"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar } from "../../docs/samples/team.ts"

const OWNER = { name: "Gabriel Stone", username: "gabe_stone", role: "Founder" } as const

const message = () => toast("Opened a message to Gabriel Stone")

export default function OpenOnHover() {
  return (
    <Popover openOnHover delay={300}>
      <PopoverTrigger variant="ghost">
        <Avatar size="xs" name={OWNER.name} src={avatar(OWNER.username)} />
        Hover for the owner
      </PopoverTrigger>
      <PopoverContent side="right" className="w-[260px]">
        <div className="flex items-center gap-3">
          <Avatar name={OWNER.name} src={avatar(OWNER.username)} />
          <div className="min-w-0">
            <PopoverTitle>{OWNER.name}</PopoverTitle>
            <PopoverDescription>{OWNER.role}, online now</PopoverDescription>
          </div>
        </div>
        <p className="mt-3 text-sm text-fg-muted">Owns Website and Mobile app. Usually replies within an hour.</p>
        <PopoverClose className="mt-3 w-full" onClick={message}>
          <MessageSquareIcon aria-hidden="true" />
          Send a message
        </PopoverClose>
      </PopoverContent>
    </Popover>
  )
}
