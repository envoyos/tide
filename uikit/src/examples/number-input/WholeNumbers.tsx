import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { NumberInput } from "@envoyos/tide-ui/number-input"
import { TextMorph } from "torph/react"

const SEAT_PRICE = 12
const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

export default function WholeNumbers() {
  const [seats, setSeats] = useState<number | null>(3)
  const change = useCallback((value: number | null) => setSeats(value), [])
  const count = seats ?? 0
  return (
    <Field className="max-w-72">
      <FieldLabel>
        Seats
        <span aria-hidden="true" className="font-normal text-fg-subtle">
          {MONEY.format(SEAT_PRICE)} each
        </span>
      </FieldLabel>
      <NumberInput value={seats} onValueChange={change} min={1} max={10} />
      <FieldDescription>
        <TextMorph className="font-medium text-fg tabular-nums">{MONEY.format(count * SEAT_PRICE)}</TextMorph>{" "}
        a month for {count === 1 ? "1 person" : `${count} people`}
        <span className="sr-only">, at {MONEY.format(SEAT_PRICE)} each</span>. Up to 10 on Team.
      </FieldDescription>
    </Field>
  )
}
