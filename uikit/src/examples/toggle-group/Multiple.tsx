import { useState } from "react"

import { BoldIcon, ItalicIcon, UnderlineIcon } from "@envoyos/tide-ui/icons"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

const BOLD = ["bold", "italic"]
const WEEK = ["mon", "wed", "fri"]
const DAYS = [
  ["mon", "Mon"],
  ["tue", "Tue"],
  ["wed", "Wed"],
  ["thu", "Thu"],
  ["fri", "Fri"]
] as const

function WorkingDays() {
  const [days, setDays] = useState<Array<string>>(WEEK)
  const names = DAYS.filter(([value]) => days.includes(value)).map(([, label]) => label)
  const summary = names.length === 0 ?
    "Never repeats" :
    names.length === 1 ?
    `Repeats every ${names[0]}` :
    `Repeats every ${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  return (
    <div className="flex flex-col items-center gap-2">
      <ToggleGroup multiple variant="solid" value={days} onValueChange={setDays} aria-label="Working days">
        {DAYS.map(([value, label]) => <ToggleGroupItem key={value} value={value}>{label}</ToggleGroupItem>)}
      </ToggleGroup>
      <span className="text-[13px] text-fg-muted" aria-live="polite">{summary}</span>
    </div>
  )
}

export default function Multiple() {
  return (
    <>
      <ToggleGroup multiple defaultValue={BOLD} aria-label="Text style">
        <ToggleGroupItem value="bold" aria-label="Bold">
          <BoldIcon aria-hidden="true" />
        </ToggleGroupItem>
        <ToggleGroupItem value="italic" aria-label="Italic">
          <ItalicIcon aria-hidden="true" />
        </ToggleGroupItem>
        <ToggleGroupItem value="underline" aria-label="Underline">
          <UnderlineIcon aria-hidden="true" />
        </ToggleGroupItem>
      </ToggleGroup>
      <WorkingDays />
    </>
  )
}
