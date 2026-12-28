import { InfoIcon } from "@envoyos/tide-ui/icons"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@envoyos/tide-ui/popover"

export default function WithArrow() {
  return (
    <Popover>
      <PopoverTrigger size="icon" variant="soft" aria-label="About roles">
        <InfoIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent arrow side="top" className="w-[240px]">
        <PopoverTitle>Roles</PopoverTitle>
        <PopoverDescription>
          Owners manage billing and members. Editors change projects. Viewers can only read.
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  )
}
