import { useCallback, useState } from "react"

import { ScrollArea } from "@envoyos/tide-ui/scroll-area"
import { Toggle } from "@envoyos/tide-ui/toggle"

const CHIPS = [
  "Design",
  "Engineering",
  "Marketing",
  "Product",
  "Support",
  "Finance",
  "Open source",
  "Research",
  "Legal",
  "People"
]

function TeamChip({
  team,
  pressed,
  onToggle
}: {
  readonly team: string
  readonly pressed: boolean
  readonly onToggle: (team: string, pressed: boolean) => void
}) {
  const change = useCallback((next: boolean) => onToggle(team, next), [onToggle, team])
  return (
    <Toggle variant="outline" pressed={pressed} onPressedChange={change} className="rounded-full">
      {team}
    </Toggle>
  )
}

export default function Horizontal() {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(["Design", "Engineering"]))
  const toggle = useCallback(
    (team: string, pressed: boolean) =>
      setChosen((current) => {
        const next = new Set(current)
        if (pressed) {
          next.add(team)
        } else {
          next.delete(team)
        }
        return next
      }),
    []
  )
  return (
    <div className="flex w-full max-w-[420px] flex-col gap-3">
      <span className="text-sm text-fg-muted tabular">
        {chosen.size === 0 ? "Every team" : `${chosen.size} of ${CHIPS.length} teams`}
      </span>
      <ScrollArea orientation="horizontal">
        <div className="flex w-max gap-2 pb-3">
          {CHIPS.map((chip) => <TeamChip key={chip} team={chip} pressed={chosen.has(chip)} onToggle={toggle} />)}
        </div>
      </ScrollArea>
    </div>
  )
}
