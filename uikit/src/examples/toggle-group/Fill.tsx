import { useState } from "react"

import { HeartIcon, StarIcon, ThumbsUpIcon } from "@envoyos/tide-ui/icons"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

const REACTIONS = [
  { value: "love", label: "Love", Icon: HeartIcon, tone: "danger", count: 12 },
  { value: "star", label: "Star", Icon: StarIcon, tone: "warning", count: 4 },
  { value: "agree", label: "Agree", Icon: ThumbsUpIcon, tone: "accent", count: 7 }
] as const
const LOVED = ["love"]

export default function Fill() {
  const [picked, setPicked] = useState<Array<string>>(LOVED)
  return (
    <ToggleGroup multiple variant="fill" value={picked} onValueChange={setPicked} aria-label="Reactions">
      {REACTIONS.map(({ Icon, count, label, tone, value }) => (
        <ToggleGroupItem key={value} value={value} tone={tone}>
          <Icon aria-hidden="true" />
          <span className="sr-only">{label}</span>
          <span className="tabular">{picked.includes(value) ? count + 1 : count}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
