import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { NameCard } from "@envoyos/tide-ui/card"

const NORTHWIND = { name: "Northwind", color: "#7c3aed", members: 1947 }

const LIVE = (
  <Badge tone="glass" size="sm" dot="pulse">
    Active
  </Badge>
)

export default function Reveal() {
  // A new key remounts the card, so it plays its one-time reveal again.
  const [run, setRun] = useState(0)
  const replay = useCallback(() => setRun((value) => value + 1), [])
  return (
    <div className="flex w-full max-w-[320px] flex-col items-center gap-5">
      <NameCard
        key={run}
        name={NORTHWIND.name}
        color={NORTHWIND.color}
        status={LIVE}
        count={NORTHWIND.members}
        countLabel="members"
        reveal
        className="w-full"
      />
      <Button variant="secondary" onClick={replay}>
        Replay
      </Button>
    </div>
  )
}
