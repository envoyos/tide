import { useCallback, useState } from "react"

import { Checkbox, CheckboxGroup } from "@envoyos/tide-ui/checkbox"
import { Label } from "@envoyos/tide-ui/label"
import { TextMorph } from "torph/react"

const TOPICS = ["Product updates", "Security alerts", "Billing receipts", "Weekly summary"]

export default function Group() {
  const [value, setValue] = useState<Array<string>>(["Security alerts", "Billing receipts"])
  const change = useCallback((next: Array<string>) => setValue(next), [])
  return (
    <CheckboxGroup value={value} onValueChange={change} allValues={TOPICS} aria-label="Email topics">
      <div className="flex items-center justify-between gap-6">
        <Label className="font-semibold">
          <Checkbox parent />
          Email me about
        </Label>
        <TextMorph className="text-[13px] text-fg-subtle tabular-nums">
          {`${value.length} of ${TOPICS.length}`}
        </TextMorph>
      </div>
      <div className="flex flex-col gap-3 pl-7">
        {TOPICS.map((topic) => (
          <Label key={topic} className="text-sm font-normal">
            <Checkbox value={topic} />
            {topic}
          </Label>
        ))}
      </div>
    </CheckboxGroup>
  )
}
