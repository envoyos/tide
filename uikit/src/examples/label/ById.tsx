import { useCallback, useId, useState } from "react"

import { Label } from "@envoyos/tide-ui/label"
import { Slider } from "@envoyos/tide-ui/slider"
import { TextMorph } from "torph/react"

const formatBudget = (value: number) => `$${value}`

export default function ById() {
  const id = useId()
  const [budget, setBudget] = useState(120)
  const change = useCallback((next: number | Array<number>) => {
    setBudget(Array.isArray(next) ? (next[0] ?? 0) : next)
  }, [])
  return (
    <div className="flex w-full max-w-80 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id} className="text-sm text-fg-muted">
          Monthly budget
        </Label>
        <TextMorph className="text-sm font-medium text-fg tabular-nums">{`${formatBudget(budget)} a month`}</TextMorph>
      </div>
      <Slider id={id} value={budget} onValueChange={change} min={0} max={500} step={10} formatValue={formatBudget} />
      <p className="text-[13px] text-fg-subtle">We email you at 80% and pause spending at the limit.</p>
    </div>
  )
}
