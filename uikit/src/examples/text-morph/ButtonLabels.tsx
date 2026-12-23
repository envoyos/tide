import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { ease } from "@envoyos/tide-ui/lib/motion"
import { TextMorph } from "torph/react"

const EASE = `cubic-bezier(${ease.snappy.join(", ")})`

const LABELS = ["Continue", "Confirm", "Confirm the order", "Done"] as const

export default function ButtonLabels() {
  const [index, setIndex] = useState(0)
  const next = useCallback(() => setIndex((value) => (value + 1) % LABELS.length), [])
  return (
    <Button className="min-w-[200px]" onClick={next}>
      <TextMorph ease={EASE} duration={420}>
        {LABELS[index] ?? LABELS[0]}
      </TextMorph>
    </Button>
  )
}
