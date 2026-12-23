import { type ChangeEvent, useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { InputAddon, InputGroup, InputGroupInput } from "@envoyos/tide-ui/input"

export default function Suffix() {
  const [rateLimit, setRateLimit] = useState("")
  // Digits only: anything else typed or pasted is dropped as it arrives.
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setRateLimit(event.target.value.replace(/\D/g, "")),
    []
  )
  return (
    <Field className="max-w-96">
      <FieldLabel>Rate limit</FieldLabel>
      <InputGroup>
        <InputGroupInput
          placeholder="120"
          inputMode="numeric"
          aria-label="Rate limit"
          value={rateLimit}
          onChange={change}
        />
        <InputAddon>requests a minute</InputAddon>
      </InputGroup>
      <FieldDescription>Requests over the limit get a 429 and a retry time.</FieldDescription>
    </Field>
  )
}
