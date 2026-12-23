import { Badge } from "@envoyos/tide-ui/badge"
import { NameCard } from "@envoyos/tide-ui/card"

const NORTHWIND = { name: "Northwind", color: "#7c3aed", members: 1947 }
const ACME = { name: "Acme Inc.", color: "#0b5db3", members: 4812 }
const FABRIKAM = { name: "Fabrikam", color: "#0b7a52", members: 312 }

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
