import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { PlusIcon, UsersIcon } from "@envoyos/tide-ui/icons"
import { TextMorph } from "torph/react"

const SPRING = { stiffness: 260, damping: 22 } as const

export default function Counters() {
  const [count, setCount] = useState(24)
  const add = useCallback(() => setCount((value) => value + 1), [])
  const addMany = useCallback(() => setCount((value) => value + 97), [])
  return (
    <div className="flex flex-col items-center gap-4">
      <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.04em] tabular">
        <TextMorph ease={SPRING}>{count.toLocaleString("en")}</TextMorph>
      </span>
      <span className="flex items-center gap-1.5 text-fg-muted">
        <UsersIcon aria-hidden="true" className="size-4 text-icon" />
        active users
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={add}>
          <PlusIcon aria-hidden="true" />
          Add one
        </Button>
        <Button variant="secondary" onClick={addMany}>
          <PlusIcon aria-hidden="true" />
          Add 97
        </Button>
      </div>
    </div>
  )
}
