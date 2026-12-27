import { useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from "@envoyos/tide-ui/command"
import { CopyIcon, PlusIcon, SettingsIcon, UserPlusIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const PLUS = <PlusIcon aria-hidden="true" />
const INVITE = <UserPlusIcon aria-hidden="true" />
const COPY = <CopyIcon aria-hidden="true" />
const SETTINGS = <SettingsIcon aria-hidden="true" />

const RESULTS: Record<string, string> = {
  "New project": "Created Untitled project",
  "Invite a teammate": "Opened the invite form",
  "Open settings": "Opened settings"
}

const KEYWORDS_PROJECT = ["new", "create", "start"]
const KEYWORDS_INVITE = ["add", "member", "teammate"]

const LINK = "https://app.example.com/p/website"

async function copyLink() {
  try {
    await navigator.clipboard.writeText(LINK)
  } catch {
    toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
    return
  }
  toast.success("Link copied", { description: "app.example.com/p/website" })
}

export default function Palette() {
  const [open, setOpen] = useState(false)
  const run = useCallback(async (value: string) => {
    setOpen(false)
    const member = TEAM.find((person) => person.name === value)
    if (member) {
      toast(`Opened ${member.name}'s profile`, { description: member.email })
      return
    }
    if (value === "Copy project link") {
      await copyLink()
      return
    }
    toast(RESULTS[value] ?? value)
  }, [])
  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      label="Search the workspace"
      trigger="Search people and actions"
    >
      <Command onAction={run} autoHighlight>
        <CommandInput aria-label="Search people and actions" placeholder="Type a name or an action…" />
        <CommandEmpty>No people or actions match.</CommandEmpty>
        <CommandList>
          <CommandGroup>
            <CommandGroupLabel>Actions</CommandGroupLabel>
            <CommandItem value="New project" icon={PLUS} shortcut="mod+n" keywords={KEYWORDS_PROJECT}>
              New project
            </CommandItem>
            <CommandItem value="Invite a teammate" icon={INVITE} keywords={KEYWORDS_INVITE}>
              Invite a teammate
            </CommandItem>
            <CommandItem value="Copy project link" icon={COPY} shortcut="mod+shift+c">
              Copy project link
            </CommandItem>
            <CommandItem value="Open settings" icon={SETTINGS} shortcut="mod+,">
              Open settings
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup>
            <CommandGroupLabel>Team</CommandGroupLabel>
            {TEAM.slice(0, 5).map((member) => (
              <CommandItem key={member.username} value={member.name}>
                <Avatar name={member.name} src={avatar(member.username)} size="sm" />
                {member.name}
                <span className="ms-auto text-[13px] font-normal text-fg-subtle">{member.role}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <CommandFooter />
      </Command>
    </CommandDialog>
  )
}
