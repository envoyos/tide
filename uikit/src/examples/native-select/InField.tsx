import { type ChangeEvent, useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { NativeSelect, NativeSelectOption } from "@envoyos/tide-ui/native-select"
import { TextMorph } from "torph/react"

const PLAN_DETAILS: Record<string, string> = {
  "": "You can change plans at any time.",
  free: "Free for up to 3 projects and 2 teammates.",
  pro: "$12 a month for unlimited projects.",
  team: "$12 per seat a month, invoiced once a year."
}

export default function InField() {
  const [plan, setPlan] = useState("")
  const change = useCallback((event: ChangeEvent<HTMLSelectElement>) => setPlan(event.target.value), [])
  return (
    <Field className="w-full max-w-[320px]">
      <FieldLabel>Plan</FieldLabel>
      <NativeSelect name="plan" value={plan} onChange={change}>
        <NativeSelectOption value="">Choose a plan</NativeSelectOption>
        <NativeSelectOption value="free">Free</NativeSelectOption>
        <NativeSelectOption value="pro">Pro</NativeSelectOption>
        <NativeSelectOption value="team">Team, billed per seat with annual invoicing</NativeSelectOption>
      </NativeSelect>
      <FieldDescription>
        <TextMorph>{PLAN_DETAILS[plan] ?? ""}</TextMorph>
      </FieldDescription>
    </Field>
  )
}
