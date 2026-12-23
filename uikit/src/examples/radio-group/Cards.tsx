import { Avatar } from "@envoyos/tide-ui/avatar"
import { RadioCard, RadioGroup } from "@envoyos/tide-ui/radio-group"

import { avatar, TEAM } from "../../docs/samples/team.ts"

export default function Cards() {
  return (
    <RadioGroup defaultValue="shadcn" aria-label="Owner" className="w-full max-w-96 gap-2">
      {TEAM.slice(0, 4).map((member) => (
        <RadioCard
          key={member.username}
          value={member.username}
          title={member.name}
          description={member.status === "offline" ? "Away until Monday" : member.role}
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
