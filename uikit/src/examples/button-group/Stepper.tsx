import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { ButtonGroup, ButtonGroupText } from "@envoyos/tide-ui/button-group"
import { MinusIcon, PlusIcon } from "@envoyos/tide-ui/icons"

const SEAT_PRICE = 12
const MIN_SEATS = 1
const MAX_SEATS = 20

export default function Stepper() {
  const [seats, setSeats] = useState(3)
  const remove = useCallback(() => setSeats((value) => Math.max(MIN_SEATS, value - 1)), [])
  const add = useCallback(() => setSeats((value) => Math.min(MAX_SEATS, value + 1)), [])

  return (
    <div className="flex flex-col items-center gap-2">
      <ButtonGroup aria-label="Seats">
        <Button
          variant="soft"
          size="icon"
          aria-label="Remove a seat"
          onClick={remove}
          disabled={seats <= MIN_SEATS}
          focusableWhenDisabled
        >
          <MinusIcon aria-hidden="true" />
        </Button>
        <ButtonGroupText className="min-w-[88px] justify-center tabular" aria-live="polite">
          {seats} {seats === 1 ? "seat" : "seats"}
        </ButtonGroupText>
        <Button
          variant="soft"
          size="icon"
          aria-label="Add a seat"
          onClick={add}
          disabled={seats >= MAX_SEATS}
          focusableWhenDisabled
        >
          <PlusIcon aria-hidden="true" />
        </Button>
      </ButtonGroup>
      <span className="text-[13px] text-fg-muted tabular">
        ${seats * SEAT_PRICE} a month, ${SEAT_PRICE} per seat
      </span>
    </div>
  )
}
