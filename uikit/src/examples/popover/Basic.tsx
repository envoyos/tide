import { useCallback, useEffect, useRef, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { CheckIcon, CopyIcon, Share2Icon } from "@envoyos/tide-ui/icons"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@envoyos/tide-ui/popover"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const PEOPLE = TEAM.slice(1, 4)

const ROLES = ["Owner", "Editor", "Viewer"] as const

export default function Basic() {
  const [copied, setCopied] = useState(false)
  // One reset timer, restarted on each copy, so rapid presses keep "Copied" up until the last one settles.
  const reset = useRef(0)
  useEffect(() => () => window.clearTimeout(reset.current), [])
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText("https://app.example.com/p/website")
    } catch {
      toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
      return
    }
    setCopied(true)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setCopied(false), 1500)
  }, [])
  return (
    <Popover>
      <PopoverTrigger>
        <Share2Icon aria-hidden="true" />
        Share
      </PopoverTrigger>
      <PopoverContent showClose className="w-[320px]">
        <PopoverTitle>Invite link</PopoverTitle>
        <PopoverDescription>Anyone with it can view the Website project.</PopoverDescription>
        <div className="mt-3 flex h-11 items-center gap-2 rounded-md bg-field ps-3 pe-1.5 text-[15px] font-medium">
          <span className="min-w-0 flex-1 truncate">app.example.com/p/website</span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={copied ? "Copied" : "Copy invite link"}
            onClick={copy}
          >
            {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          </Button>
        </div>
        <p className="mt-4 mb-2 text-[12px] font-medium text-fg-subtle">People with access</p>
        <ul className="flex flex-col gap-2.5">
          {PEOPLE.map((person, index) => (
            <li key={person.username} className="flex items-center gap-3 text-sm">
              <Avatar size="sm" name={person.name} src={avatar(person.username)} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{person.name}</span>
                <span className="truncate text-[12px] text-fg-muted">{person.email}</span>
              </span>
              <span className="text-[13px] text-fg-muted">{ROLES[index]}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
