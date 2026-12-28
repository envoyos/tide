import { type ChangeEvent, useCallback, useState } from "react"

import { UsersIcon } from "@envoyos/tide-ui/icons"
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger
} from "@envoyos/tide-ui/popover"
import { toast } from "@envoyos/tide-ui/toast"

const MAX_SEATS = 500

export default function InlineEditing() {
  const [seats, setSeats] = useState(10)
  const [draft, setDraft] = useState("10")
  const count = Number(draft)
  const valid = Number.isInteger(count) && count >= 1 && count <= MAX_SEATS
  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => setDraft(event.target.value), [])
  // Opening starts from the saved value, so a cancelled edit never leaks into the next one.
  const reset = useCallback((open: boolean) => {
    if (open) {
      setDraft(String(seats))
    }
  }, [seats])
  const save = useCallback(() => {
    setSeats(count)
    toast.success(`Plan updated to ${count} seats`, { description: `$${count * 12} a month` })
  }, [count])
  return (
    <Popover onOpenChange={reset}>
      <PopoverTrigger variant="outline">
        <UsersIcon aria-hidden="true" />
        Plan: {seats} seats
      </PopoverTrigger>
      <PopoverContent className="w-[280px]">
        <PopoverTitle>Seats</PopoverTitle>
        <PopoverDescription>$12 per seat each month.</PopoverDescription>
        <label className="mt-3 flex h-11 items-center gap-2 rounded-md bg-field px-3 transition-shadow focus-within:shadow-focus">
          <input
            value={draft}
            onChange={change}
            inputMode="numeric"
            aria-label="Seats"
            aria-invalid={!valid}
            className="min-w-0 flex-1 bg-transparent font-medium tabular outline-none"
          />
          <span className="text-fg-subtle">seats</span>
        </label>
        <p className="mt-1.5 text-[13px] text-fg-muted tabular" aria-live="polite">
          {valid ? `$${count * 12} a month` : `Enter 1 to ${MAX_SEATS} seats`}
        </p>
        <div className="mt-3 flex gap-2">
          <PopoverClose variant="ghost" className="min-w-0 flex-1">
            Cancel
          </PopoverClose>
          <PopoverClose variant="primary" className="min-w-0 flex-1" disabled={!valid} onClick={save}>
            Save
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  )
}
