import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { CircleCheckIcon } from "@envoyos/tide-ui/icons"
import { Input } from "@envoyos/tide-ui/input"
import { TextMorph } from "torph/react"

import { teamMember } from "../../docs/samples/team.ts"

const EVAN = teamMember("elin_sato")
const NAME_LIMIT = 32
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function HelpAndErrors() {
  const [name, setName] = useState(EVAN.name)
  // Half typed, so the check on leaving the field has something to catch.
  const [email, setEmail] = useState(EVAN.email.slice(0, EVAN.email.indexOf("@") + 1))
  const [checked, setChecked] = useState(true)
  const changeName = useCallback((value: string) => setName(value), [])
  const changeEmail = useCallback((value: string) => {
    setEmail(value)
    setChecked(false)
  }, [])
  const check = useCallback(() => setChecked(true), [])
  const tooLong = name.length > NAME_LIMIT
  const emailValid = EMAIL.test(email.trim())
  const emailInvalid = checked && email.trim() !== "" && !emailValid
  return (
    <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
      <Field invalid={tooLong}>
        {/* The count describes the input instead of naming it, so its name stays "Display name" as you type. */}
        <div className="flex items-center justify-between gap-2">
          <FieldLabel>Display name</FieldLabel>
          <FieldDescription className="tabular-nums">
            <TextMorph>{`${name.length}/${NAME_LIMIT}`}</TextMorph>
          </FieldDescription>
        </div>
        <Input value={name} onValueChange={changeName} placeholder={EVAN.name} autoComplete="name" />
        {tooLong ?
          <FieldError>Keep it to {NAME_LIMIT} characters</FieldError> :
          <FieldDescription>Shown on your profile and in comments.</FieldDescription>}
      </Field>
      <Field invalid={emailInvalid}>
        <FieldLabel>Email</FieldLabel>
        <Input
          type="email"
          value={email}
          onValueChange={changeEmail}
          onBlur={check}
          placeholder="you@example.com"
          autoComplete="email"
        />
        {emailInvalid ?
          <FieldError>Enter an email like name@example.com</FieldError> :
          checked && emailValid ?
          (
            <FieldDescription className="flex items-center gap-1.5 text-valid-fg">
              <CircleCheckIcon aria-hidden="true" className="size-4" />
              We&apos;ll send a confirmation link here
            </FieldDescription>
          ) :
          <FieldDescription>Checked when you leave the field.</FieldDescription>}
      </Field>
    </div>
  )
}
