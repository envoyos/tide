import { useCallback, useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { toast } from "@envoyos/tide-ui/toast"
import { BuildingIcon, CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react"

const PLUS = <PlusIcon aria-hidden="true" />

const MANY_WORKSPACES = [
  "Acme Inc.",
  "Globex",
  "Initech",
  "Umbrella",
  "Hooli",
  "Stark Industries",
  "Wayne Enterprises",
  "Soylent",
  "Vandelay Industries",
  "Pied Piper",
  "Dunder Mifflin",
  "Wonka Industries",
  "Cyberdyne",
  "Oscorp"
] as const

export default function LongMenus() {
  const [workspace, setWorkspace] = useState<string>(MANY_WORKSPACES[0])
  const choose = useCallback((value: string) => {
    if (value === "add") {
      toast("Opened the new workspace form")
      return
    }
    setWorkspace(value)
  }, [])
  return (
    <DropdownMenu onAction={choose}>
      <DropdownMenuTrigger variant="secondary">
        <BuildingIcon aria-hidden="true" />
        {workspace}
        <ChevronsUpDownIcon aria-hidden="true" className="text-icon" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-[min(var(--available-height),320px)]">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{MANY_WORKSPACES.length} workspaces</DropdownMenuLabel>
          {MANY_WORKSPACES.map((name) => (
            <DropdownMenuItem key={name} value={name}>
              {name}
              {name === workspace ? <CheckIcon aria-label="Current" className="ms-auto text-accent" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem value="add" icon={PLUS}>
          Add a workspace with a much longer label than usual
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
