import { useCallback, useMemo, useState } from "react"

import { Field, FieldLabel } from "@envoyos/tide-ui/field"
import { PasswordInput } from "@envoyos/tide-ui/password-input"
import { Progress } from "@envoyos/tide-ui/progress"
import { CheckIcon } from "lucide-react"
import { TextMorph } from "torph/react"

const RULES = [
  { label: "At least 12 characters", passes: (value: string) => value.length >= 12 },
  {
    label: "An uppercase and a lowercase letter",
    passes: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value)
  },
  { label: "A number", passes: (value: string) => /\d/.test(value) },
  { label: "A symbol, like ! or #", passes: (value: string) => /[^a-zA-Z\d]/.test(value) }
] as const

const STRENGTH = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const

function RuleBadge({ met }: { readonly met: boolean }) {
  return met ?
    (
      <span
        aria-hidden="true"
        className="grid size-4 shrink-0 place-items-center rounded-full bg-valid-solid text-white [&_svg]:size-2.5"
      >
        <CheckIcon strokeWidth={3.5} />
      </span>
    ) :
    <span aria-hidden="true" className="size-4 shrink-0 rounded-full bg-field-2" />
}

export default function StrengthRules() {
  const [password, setPassword] = useState("Sunrise2026")
  const change = useCallback((value: string) => setPassword(value), [])
  const passed = RULES.filter((rule) => rule.passes(password)).length
  const strength = useMemo(
    () => <TextMorph className="text-[13px] font-medium">{STRENGTH[passed] ?? "Strong"}</TextMorph>,
    [passed]
  )
  return (
    <Field className="max-w-96">
      <FieldLabel>New password</FieldLabel>
      <PasswordInput value={password} onValueChange={change} autoComplete="new-password" />
      <Progress
        value={(passed / RULES.length) * 100}
        size="sm"
        aria-label="Password strength"
        label={strength}
        className="mt-1"
      />
      <ul className="flex flex-col gap-1.5 pt-1">
        {RULES.map((rule) => {
          const ok = rule.passes(password)
          return (
            <li
              key={rule.label}
              className={ok
                ? "flex items-center gap-2 text-[13px] text-valid-fg dark:text-valid"
                : "flex items-center gap-2 text-[13px] text-fg-subtle"}
            >
              <RuleBadge met={ok} />
              {rule.label}
              <span className="sr-only">{ok ? ", done" : ", not yet"}</span>
            </li>
          )
        })}
      </ul>
    </Field>
  )
}
