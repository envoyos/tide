import { Badge } from "@envoyos/tide-ui/badge"
import { NameCard } from "@envoyos/tide-ui/card"

import { ACME, FABRIKAM, NORTHWIND } from "../../docs/samples/workspaces.ts"

const LIVE = (
  <Badge tone="glass" size="sm" dot="pulse">
    Active
  </Badge>
)

const PAUSED = (
  <Badge tone="glass" size="sm" dot>
    Paused
  </Badge>
)

export default function NameCards() {
  return (
    <>
      <NameCard
        name={ACME.name}
        color={ACME.color}
        status={LIVE}
        count={ACME.members}
        countLabel="members"
        className="w-[300px]"
      />
      <NameCard
        name={FABRIKAM.name}
        color={FABRIKAM.color}
        status={PAUSED}
        count={FABRIKAM.members}
        countLabel="members"
        className="w-[300px]"
      />
      <NameCard
        name="A workspace with a very long name"
        color={NORTHWIND.color}
        count={0}
        countLabel="members"
        className="w-[300px]"
      />
    </>
  )
}
