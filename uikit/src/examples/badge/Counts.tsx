import { useCallback, useState } from "react"

import { BadgeCount } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { AtSignIcon, CheckCheckIcon, InboxIcon, MailPlusIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

export default function Counts() {
  const [inbox, setInbox] = useState(24)
  const [mentions, setMentions] = useState(3)
  const receive = useCallback(() => {
    setInbox((value) => value + 1)
    toast("New message from Leah Moreno", { description: "Re: Website launch checklist" })
  }, [])
  const readAll = useCallback(() => {
    setInbox(0)
    setMentions(0)
    toast.success("Marked everything as read")
  }, [])
  return (
    <div className="flex w-full max-w-[320px] flex-col gap-4">
      <ul className="flex flex-col rounded-xl bg-bg p-1.5 shadow-card dark:bg-bg-2">
        <li className="flex h-10 items-center gap-3 px-2.5 font-medium">
          <InboxIcon aria-hidden="true" className="size-4 text-icon" />
          Inbox
          {inbox > 0 ? <BadgeCount count={inbox} className="ml-auto" /> : null}
        </li>
        <li className="flex h-10 items-center gap-3 px-2.5 font-medium">
          <AtSignIcon aria-hidden="true" className="size-4 text-icon" />
          Mentions
          {mentions > 0 ? <BadgeCount count={mentions} className="ml-auto bg-accent-solid text-white" /> : null}
        </li>
      </ul>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={receive}>
          <MailPlusIcon aria-hidden="true" />
          Receive
        </Button>
        <Button variant="ghost" onClick={readAll} disabled={inbox === 0 && mentions === 0} focusableWhenDisabled>
          <CheckCheckIcon aria-hidden="true" />
          Mark all read
        </Button>
      </div>
    </div>
  )
}
