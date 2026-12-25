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
import type { PairOutcome } from "../../protocol/Status.ts"
import { pairAtom } from "../atoms.ts"
import { Problem } from "../Problem.tsx"

interface Refusal {
  readonly tone: "danger" | "warning"
  readonly message: string
}

// What tide answered a code, said for the person who typed it.
const refusalOf = (outcome: PairOutcome["outcome"] | "notAllowed"): Refusal | null => {
  switch (outcome) {
    case "paired":
      return null
    case "notAllowed":
      return { tone: "warning", message: "The extension needs to reach tide at this address." }
    case "outdated":
      return { tone: "warning", message: "Update the extension, then pair it again with a new code from Tide." }
    case "unknownCode":
      return {
        tone: "danger",
        message: "That code didn't work. It may be used or past its 10 minutes. Make a new one in tide."
      }
    case "deviceLimit":
      return { tone: "danger", message: "You have as many devices as tide allows. Remove one in Settings, Devices." }
    case "tooManyTries":
      return { tone: "warning", message: "Too many codes tried from here. Try again in an hour." }
    case "unreachable":
      return { tone: "warning", message: "Can't reach tide at this address." }
  }
}

/**
 * Pairs the extension with tide: tide's address and the 8-character code from its Settings, Devices, Pair the
 * extension. The background redeems the code, keeps the token and uploads what waits.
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
        <FieldLabel>Tide address</FieldLabel>
        <Input
          value={serverUrl}
          onValueChange={setServerUrl}
          placeholder="https://tide.example.com"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <FieldError match={badAddress}>Enter your HTTPS Tide address.</FieldError>
      </Field>
      <Field invalid={badCode}>
        <FieldLabel>Pairing code</FieldLabel>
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
        <FieldDescription>In tide, open Settings, Devices and choose Pair the extension.</FieldDescription>
        <FieldError match={badCode}>A code has 8 letters and digits, like ABCD-2345.</FieldError>
      </Field>
      {refusal !== null && <Alert tone={refusal.tone}>{refusal.message}</Alert>}
      <Problem title="Pairing didn't finish" result={paired} />
      <div>
        <Button type="submit" variant="accent" disabled={!ready}>
          {paired.waiting ? "Pairing" : "Pair"}
        </Button>
      </div>
    </form>
  )
}
