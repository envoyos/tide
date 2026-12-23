import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList
} from "@envoyos/tide-ui/autocomplete"
import { Avatar } from "@envoyos/tide-ui/avatar"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const MEMBERS = TEAM.slice(0, 8).map((member) => ({
  ...member,
  // The field matches an email too, while a pick fills in only the name.
  keywords: [member.email],
  // Hidden, because the item's label already names the person.
  icon: (
    <span aria-hidden="true" className="inline-flex">
      <Avatar name={member.name} src={avatar(member.username)} size="xs" />
    </span>
  )
}))

export default function Basic() {
  return (
    <div className="w-80">
      <Autocomplete>
        <AutocompleteLabel>Assign to</AutocompleteLabel>
        <AutocompleteInput placeholder="Name or email" />
        <AutocompleteContent>
          <AutocompleteEmpty>Nothing found</AutocompleteEmpty>
          <AutocompleteList>
            {MEMBERS.map((member) => (
              <AutocompleteItem
                key={member.username}
                value={member.name}
                label={member.name}
                keywords={member.keywords}
                icon={member.icon}
                hint={member.email}
              >
                {member.name}
              </AutocompleteItem>
            ))}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </div>
  )
}
