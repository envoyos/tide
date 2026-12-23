import { useCallback, useState } from "react"

import { ease } from "@envoyos/tide-ui/lib/motion"
import { TextMorph } from "torph/react"

const EASE = `cubic-bezier(${ease.snappy.join(", ")})`

const STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Returned"] as const

export default function StatusText() {
  const [index, setIndex] = useState(0)
  const next = useCallback(() => setIndex((value) => (value + 1) % STATUSES.length), [])
  return (
    <button
      type="button"
      onClick={next}
      className="inline-flex h-10 items-center rounded-full bg-bg px-4 font-semibold shadow-card press focus-ring dark:bg-bg-2"
    >
      <TextMorph ease={EASE}>{`The order is ${(STATUSES[index] ?? STATUSES[0]).toLowerCase()}`}</TextMorph>
    </button>
  )
}
