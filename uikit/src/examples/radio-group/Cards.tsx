import { Avatar } from "@envoyos/tide-ui/avatar"
import { RadioCard, RadioGroup } from "@envoyos/tide-ui/radio-group"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const OWNERS = ["iris_chen", "leah_moreno", "dev_malhotra", "gabe_stone"].map(teamMember)

export default function Cards() {
  return (
    <RadioGroup defaultValue="iris_chen" aria-label="Owner" className="w-full max-w-96 gap-2">
      {OWNERS.map((member) => (
        <RadioCard
          key={member.username}
          value={member.username}
          title={member.name}
          description={member.status === "offline" ? "Offline until Monday" : member.role}
          // The card's title already names the member, so the portrait stays out of the accessible name.
          icon={
            <span aria-hidden="true" className="inline-flex">
              <Avatar name={member.name} src={avatar(member.username)} size="sm" />
            </span>
          }
          disabled={member.status === "offline"}
        />
      ))}
    </RadioGroup>
  )
}
