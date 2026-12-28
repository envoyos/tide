import { useCallback, useState } from "react"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList
} from "@envoyos/tide-ui/command"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@envoyos/tide-ui/dialog"
import { FolderIcon, SearchIcon } from "@envoyos/tide-ui/icons"
import { Kbd } from "@envoyos/tide-ui/kbd"
import { toast } from "@envoyos/tide-ui/toast"
import { formatShortcut } from "@ui-sdk/core/shortcuts"

import { PROJECTS } from "../../docs/samples/team.ts"

const SHORTCUT = "mod+k"

const FOLDER = <FolderIcon aria-hidden="true" />

export default function InButton() {
  const [open, setOpen] = useState(false)
  const run = useCallback((value: string) => {
    setOpen(false)
    toast(`Opened ${value}`)
  }, [])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger variant="soft" shortcut={SHORTCUT} className="w-64 justify-start text-fg-muted">
        <SearchIcon aria-hidden="true" />
        Search projects
        {/* "mod" is Command on Apple platforms and Control elsewhere, so the cap shows the keys this platform binds. */}
        <Kbd size="sm" className="ml-auto">
          {formatShortcut(SHORTCUT)}
        </Kbd>
      </DialogTrigger>
      <DialogContent showClose={false} className="mt-[12vh] mb-auto w-[min(480px,calc(100%-2rem))]">
        <DialogTitle className="sr-only">Search projects</DialogTitle>
        <Command onAction={run} autoHighlight>
          <CommandInput aria-label="Search projects" placeholder="Search projects…" />
          <CommandEmpty>No projects match.</CommandEmpty>
          <CommandList>
            <CommandGroup>
              <CommandGroupLabel>Projects</CommandGroupLabel>
              {PROJECTS.map((project) => (
                <CommandItem key={project.id} value={project.name} icon={FOLDER}>
                  {project.name}
                  <span className="ms-auto text-[13px] font-normal text-fg-subtle">{project.description}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
