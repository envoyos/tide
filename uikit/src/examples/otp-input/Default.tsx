import { useCallback, useEffect, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { OTPInput } from "@envoyos/tide-ui/otp-input"
import { Spinner } from "@envoyos/tide-ui/spinner"
import { toast } from "@envoyos/tide-ui/toast"
import { CheckIcon, RotateCwIcon } from "lucide-react"
import { TextMorph } from "torph/react"

import { teamMember } from "../../docs/samples/team.ts"

const RESEND_AFTER = 30
const EMAIL = teamMember("gabe_stone").email

type Status = "idle" | "checking" | "verified" | "wrong"

export default function Default() {
  const [code, setCode] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const [wait, setWait] = useState(RESEND_AFTER)

  useEffect(() => {
    if (status !== "checking") {
      return
    }
    const timer = setTimeout(() => setStatus(code === "000000" ? "wrong" : "verified"), 700)
    return () => clearTimeout(timer)
  }, [code, status])

  useEffect(() => {
    if (wait === 0) {
      return
    }
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const commit = useCallback(() => setStatus("checking"), [])
  const change = useCallback((value: string) => {
    setCode(value)
    setStatus("idle")
  }, [])
  const resend = useCallback(() => {
    setCode("")
    setStatus("idle")
    setWait(RESEND_AFTER)
    toast.success(`We sent a new code to ${EMAIL}`)
  }, [])

  return (
    <div className="flex flex-col items-center gap-5">
      <Field className="items-center" invalid={status === "wrong"}>
        <FieldLabel>Enter the code we sent to {EMAIL}</FieldLabel>
        <OTPInput
          value={code}
          onValueChange={change}
          onValueCommit={commit}
          disabled={status === "checking" || status === "verified"}
          // Locked once verified, but not dimmed: the green row is the answer.
          className={status === "verified" ? "data-disabled:opacity-100" : ""}
        />
        {status === "wrong" ?
          <FieldError>That code didn&apos;t match. Check the email and try again.</FieldError> :
          (
            <FieldDescription
              className={status === "verified" ?
                "flex items-center gap-1.5 font-medium text-valid-fg dark:text-valid" :
                "flex items-center gap-1.5"}
            >
              {status === "checking" ? <Spinner size={14} /> : null}
              {status === "verified" ?
                (
                  <span
                    aria-hidden="true"
                    className="grid size-4 shrink-0 place-items-center rounded-full bg-valid-solid text-white [&_svg]:size-2.5"
                  >
                    <CheckIcon strokeWidth={3.5} />
                  </span>
                ) :
                null}
              <TextMorph>
                {status === "checking" ?
                  "Checking the code" :
                  status === "verified" ?
                  "Verified. You're signed in." :
                  "Any code passes; 000000 fails"}
              </TextMorph>
            </FieldDescription>
          )}
      </Field>
      <Button variant="ghost" disabled={wait > 0} onClick={resend}>
        <RotateCwIcon aria-hidden="true" />
        <span className="tabular-nums">{wait > 0 ? `Resend code in ${wait}s` : "Resend code"}</span>
      </Button>
    </div>
  )
}
