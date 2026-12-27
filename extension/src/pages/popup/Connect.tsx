import { useAtom } from "@effect/atom-react/Hooks"
import { pairingCodeOf } from "@envoyos/tide-domain/devices/Pairing"
import { Alert } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type FormEvent, useCallback, useState } from "react"
import { serverOrigin } from "../../platform/Settings.ts"
import { pairAtom } from "../atoms.ts"
import { Problem } from "../Problem.tsx"
import { refusalOf } from "../Refusal.ts"

/**
 * Pairs the extension by hand: Tide's address and the 8-character code from its Settings, Extension. The background redeems the code, keeps the token and uploads what waits.
 */
export function Connect({ serverUrl: initialUrl }: { readonly serverUrl: string }) {
  const [serverUrl, setServerUrl] = useState(initialUrl)
  const [code, setCode] = useState("")
  const [paired, pair] = useAtom(pairAtom)

  const origin = serverOrigin(serverUrl)
  const valid = Option.isSome(pairingCodeOf(code))
  const badAddress = serverUrl !== "" && origin === undefined
  // Said once eight characters are in, not while typing.
  const badCode = code.replace(/[\s-]/g, "").length >= 8 && !valid
  const ready = origin !== undefined && valid && !paired.waiting
  const refusal = AsyncResult.isSuccess(paired) && !paired.waiting ? refusalOf(paired.value) : null

  const submit = useCallback((event: FormEvent) => {
    event.preventDefault()
    if (origin !== undefined && valid) pair({ serverUrl: origin, code })
  }, [code, origin, pair, valid])

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <Field invalid={badAddress}>
        <FieldLabel>tide address</FieldLabel>
        <Input
          value={serverUrl}
          onValueChange={setServerUrl}
          placeholder="https://tide.example.com"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <FieldError match={badAddress}>Enter your HTTPS tide address.</FieldError>
      </Field>
      <Field invalid={badCode}>
        <FieldLabel>Code</FieldLabel>
        <Input
          value={code}
          onValueChange={setCode}
          placeholder="ABCD-2345"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={9}
          className="font-mono tracking-[0.08em] uppercase"
        />
        <FieldDescription>In tide: Settings, Extension, Use a code instead.</FieldDescription>
        <FieldError match={badCode}>A code has 8 letters and digits, like ABCD-2345.</FieldError>
      </Field>
      {refusal !== null && <Alert tone={refusal.tone}>{refusal.message}</Alert>}
      <Problem title="Connecting didn't finish" result={paired} />
      <div>
        <Button type="submit" variant="accent" disabled={!ready}>
          {paired.waiting ? "Connecting" : "Connect"}
        </Button>
      </div>
    </form>
  )
}
