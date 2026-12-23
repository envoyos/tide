import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Slider } from "@envoyos/tide-ui/slider"
import { TextMorph } from "torph/react"

const formatPercent = (value: number) => `${String(value)}%`

export default function Controlled() {
  const [value, setValue] = useState(70)
  const change = useCallback((next: number | Array<number>) => {
    setValue(Array.isArray(next) ? (next[0] ?? 0) : next)
  }, [])
  return (
    <Field className="max-w-80">
      <FieldLabel>
        Storage for backups
        <span aria-hidden="true">
          <TextMorph className="text-fg tabular-nums">{formatPercent(value)}</TextMorph>
        </span>
      </FieldLabel>
      <Slider
        value={value}
        onValueChange={change}
        min={0}
        max={100}
        step={5}
        format={formatPercent}
        formatValue={formatPercent}
      />
      <FieldDescription>
        <TextMorph className="tabular-nums">{`${value * 2} of 200 GB kept for backups`}</TextMorph>
      </FieldDescription>
    </Field>
  )
}
