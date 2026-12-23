import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { TextMorph } from "torph/react"

const BIO_LIMIT = 160

export default function Default() {
  const [bio, setBio] = useState("Design engineer. Building calm interfaces and the tools behind them.")
  const change = useCallback((value: string) => setBio(value), [])
  const left = BIO_LIMIT - bio.length
  return (
    <Field className="max-w-96" invalid={left < 0}>
      <FieldLabel>
        Bio
        {/* Out of the field's name, so it does not change on every keystroke. The description says the limit. */}
        <span aria-hidden="true">
          <TextMorph className="text-[13px] font-normal text-fg-subtle tabular-nums">
            {left < 0 ? `${-left} over` : `${left} left`}
          </TextMorph>
        </span>
      </FieldLabel>
      <Textarea value={bio} onValueChange={change} placeholder="Tell people a little about yourself" />
      {left < 0 ?
        <FieldError>Keep it to {BIO_LIMIT} characters.</FieldError> :
        <FieldDescription>Shown on your public profile. Up to {BIO_LIMIT} characters.</FieldDescription>}
    </Field>
  )
}
