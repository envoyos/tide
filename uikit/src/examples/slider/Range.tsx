import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Slider } from "@envoyos/tide-ui/slider"
import { TextMorph } from "torph/react"

const RANGE: Array<number> = [200, 800]
const RANGE_LABELS = ["Lowest price", "Highest price"] as const
const PRODUCT_PRICES = [49, 120, 180, 240, 310, 420, 499, 560, 640, 799, 880, 950] as const
const formatPrice = (value: number) => `$${String(value)}`

export default function Range() {
  const [range, setRange] = useState<Array<number>>(RANGE)
  const change = useCallback((next: number | Array<number>) => {
    setRange(Array.isArray(next) ? next : [next])
  }, [])
  const [low = 0, high = 0] = range
  const matching = PRODUCT_PRICES.filter((price) => price >= low && price <= high).length
  return (
    <Field className="max-w-80">
      <FieldLabel>
        Price range
        <span aria-hidden="true">
          <TextMorph className="text-fg tabular-nums">{`${formatPrice(low)} to ${formatPrice(high)}`}</TextMorph>
        </span>
      </FieldLabel>
      <Slider
        value={range}
        onValueChange={change}
        min={0}
        max={1000}
        step={50}
        format={formatPrice}
        formatValue={formatPrice}
        thumbLabels={RANGE_LABELS}
      />
      <FieldDescription>
        <TextMorph className="tabular-nums">
          {matching === 1 ? "1 product in range" : `${matching} products in range`}
        </TextMorph>
      </FieldDescription>
    </Field>
  )
}
