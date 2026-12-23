import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Slider } from "@envoyos/tide-ui/slider"
import { TextMorph } from "torph/react"

const ORDER_TOTAL = 240
const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const formatRate = (value: number) => `${(value * 100).toFixed(1)}%`

export default function Single() {
  const [rate, setRate] = useState(0.02)
  const change = useCallback((next: number | Array<number>) => {
    setRate(Array.isArray(next) ? (next[0] ?? 0) : next)
  }, [])
  return (
    <Field className="max-w-80">
      <FieldLabel>
        Sales tax rate
        <span aria-hidden="true">
          <TextMorph className="text-fg tabular-nums">{formatRate(rate)}</TextMorph>
        </span>
      </FieldLabel>
      <Slider
        value={rate}
        onValueChange={change}
        min={0}
        max={0.1}
        step={0.005}
        format={formatRate}
        formatValue={formatRate}
      />
      <FieldDescription>
        <TextMorph className="tabular-nums">
          {`${MONEY.format(ORDER_TOTAL * rate)} on a ${MONEY.format(ORDER_TOTAL)} order`}
        </TextMorph>
      </FieldDescription>
    </Field>
  )
}
