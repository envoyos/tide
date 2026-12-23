import { Avatar } from "@envoyos/tide-ui/avatar"
import {
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValueChips
} from "@envoyos/tide-ui/combobox"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const MEMBERS = TEAM.slice(0, 8).map((member) => ({
  ...member,
  // Hidden, because the item's label already names the person.
  icon: (
    <span aria-hidden="true" className="inline-flex">
      <Avatar name={member.name} src={avatar(member.username)} size="xs" />
    </span>
  )
}))

const REVIEWERS = ["leah_moreno", "iris_chen"]

// Chips for the starting reviewers render before the list has mounted their items.
const memberName = (username: string) => MEMBERS.find((member) => member.username === username)?.name ?? username

export default function Multiple() {
  return (
    <div className="w-96">
      <Combobox multiple defaultValue={REVIEWERS} itemToLabel={memberName}>
        <ComboboxLabel>Reviewers</ComboboxLabel>
        <ComboboxField>
          <ComboboxChips>
            <ComboboxValueChips />
            <ComboboxInput placeholder="Add a reviewer" className="ps-2" />
          </ComboboxChips>
          <ComboboxTrigger />
        </ComboboxField>
        <ComboboxContent>
          <ComboboxEmpty>Nobody matches</ComboboxEmpty>
          <ComboboxList>
            {MEMBERS.map((member) => (
              <ComboboxItem key={member.username} value={member.username} label={member.name} icon={member.icon}>
                {member.name}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
