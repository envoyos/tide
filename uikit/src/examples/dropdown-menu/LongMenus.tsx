import { useCallback, useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { BuildingIcon, ChevronsUpDownIcon, PlusIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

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

const addWorkspace = () => toast("Opened the new workspace form")

export default function LongMenus() {
  const [workspace, setWorkspace] = useState<string>(MANY_WORKSPACES[0])
  const choose = useCallback((value: string | null) => {
    if (value !== null) {
      setWorkspace(value)
    }
  }, [])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="secondary">
        <BuildingIcon aria-hidden="true" />
        {workspace}
        <ChevronsUpDownIcon aria-hidden="true" className="text-icon" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-[min(var(--available-height),320px)]">
        <DropdownMenuRadioGroup value={workspace} onValueChange={choose}>
          <DropdownMenuLabel>{MANY_WORKSPACES.length} workspaces</DropdownMenuLabel>
          {MANY_WORKSPACES.map((name) => (
            <DropdownMenuRadioItem key={name} value={name} closeOnSelect>
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={PLUS} onSelect={addWorkspace}>
          Add a workspace with a much longer label than usual
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
