import { useCallback, useState } from "react"

import { PairingCode as Code } from "@envoyos/tide-domain/devices/Pairing"
import { Button } from "@envoyos/tide-ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@envoyos/tide-ui/dialog"
import { Field, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"
import { ExtensionScopes, PairingCode } from "@envoyos/tide-ui/tide/devices/pairing"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Pairing dialog",
  group: "Settings",
  order: 2,
  lead:
    "Pairs the extension from Settings → Devices: a name and the extension's three scopes, then a one-time code with its countdown.",
  uses: ["@ui-sdk/react/dialog", "usehooks-ts"]
}

type State = "name" | "failed" | "code" | "runOut"

const OPTIONS = [
  ["name", "Choosing the name"],
  ["failed", "Code not made"],
  ["code", "Showing the code"],
  ["runOut", "Run out"]
] as const
const MINUTE = 60_000
const NAME_LIMIT = 50
const PROBLEM = "The code wasn't made. Try again in a moment."
// Example codes: a renewed one differs, so the change shows.
const CODES = [Code.make("K7QF2MXP"), Code.make("W4HT9NRC")] as const
const ADDRESS = "https://tide.example.com"

// An example's expiry, made when it is picked so the code counts down from then; run out is a second ago.
const expiryOf = (state: State) => new Date(Date.now() + (state === "runOut" ? -1000 : 10 * MINUTE))

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The name field's error, as the app's form says it. */
const nameError = (name: string) =>
  name.trim().length === 0 ?
    "Give it a name." :
    name.trim().length > NAME_LIMIT ?
    `Keep it to ${NAME_LIMIT} characters.` :
    undefined

function NameForm({ name, onName, failed }: {
  readonly name: string
  readonly onName: (name: string) => void
  readonly failed: boolean
}) {
  const error = nameError(name)
  return (
    <div className="flex flex-col gap-5">
      <Field invalid={error !== undefined}>
        <FieldLabel>Name</FieldLabel>
        <Input value={name} onValueChange={onName} placeholder="Chrome on the laptop" />
        {error === undefined ? null : <FieldError match>{error}</FieldError>}
      </Field>
      <div className="grid gap-2">
        <p aria-hidden="true" className="text-sm leading-5 font-medium text-fg-muted">It may</p>
        <ExtensionScopes />
      </div>
      {failed ? <p role="alert" className="text-[14px] text-danger-fg">{PROBLEM}</p> : null}
    </div>
  )
}

function States() {
  const [picked, setPicked] = useState(() => ({ state: "name" as State, expiresAt: expiryOf("name"), renewals: 0 }))
  const [name, setName] = useState("Chrome on macOS")
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const pick = useCallback((state: State) => setPicked({ state, expiresAt: expiryOf(state), renewals: 0 }), [])
  // A new code works 10 minutes from now, as the web's dialog asks the API for.
  const renew = useCallback(async () => {
    setRenewing(true)
    await wait(600)
    setRenewing(false)
    setPicked((current) => ({ state: "code", expiresAt: expiryOf("code"), renewals: current.renewals + 1 }))
  }, [])
  // "Code not made" keeps failing, so its error line shows again after each try.
  const getCode = useCallback(async () => {
    if (nameError(name) !== undefined) return
    setSubmitting(true)
    await wait(800)
    setSubmitting(false)
    setPicked((current) => current.state === "failed" ? current : { ...current, state: "code" })
  }, [name])
  const show = useCallback(() => setOpen(true), [])
  const hide = useCallback(() => setOpen(false), [])
  const naming = picked.state === "name" || picked.state === "failed"
  const content = naming ?
    <NameForm name={name} onName={setName} failed={picked.state === "failed"} /> :
    (
      <PairingCode
        code={CODES[picked.renewals % CODES.length] ?? CODES[0]}
        expiresAt={picked.expiresAt}
        address={ADDRESS}
        renewing={renewing}
        onRenew={renew}
      />
    )

  return (
    <div className="flex w-full max-w-[480px] flex-col gap-4">
      <DemoBar>
        <ChoiceBar label="Example state" options={OPTIONS} value={picked.state} onChange={pick} />
      </DemoBar>
      <div className="rounded-[20px] bg-bg p-6 shadow-card dark:bg-bg-2">{content}</div>
      <Button variant="secondary" className="self-center" onClick={show}>Open as a dialog</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:w-[480px]">
          <DialogHeader>
            <DialogTitle>{naming ? "Pair the extension" : `Pair ${name.trim()}`}</DialogTitle>
            <DialogDescription>
              {naming ?
                "Get a one-time code, then enter it in the extension's popup to connect it to tide." :
                "It shows under Devices once the extension uses the code."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>{content}</DialogBody>
          <DialogFooter>
            {naming ? <Button variant="secondary" onClick={hide}>Cancel</Button> : null}
            {naming ?
              <Button loading={submitting} onClick={getCode}>Get a code</Button> :
              <Button onClick={hide}>Done</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function PairingDialogPage() {
  return (
    <Section
      title="States"
      lead="Choosing the name, a code that wasn't made, showing the code (counting down each second), and run out, with a new code a press away."
    >
      <Preview height="lg">
        <States />
      </Preview>
      <Note>
        The name starts as the browser's ("Chrome on macOS") and takes up to 50 characters. The scopes are fixed, so
        they are chips, not checkboxes. Get a code shows it is working until the code arrives. If no code was made, a
        line under the form says so.
      </Note>
      <Note>
        The code is eight characters without 0, 1, O or I, shown as two groups of four. It works once, for 10 minutes.
        Once it runs out, it is struck through and the steps dim. Get a new code asks for another with the same name.
        Closing the dialog forgets the code. Agents connect through New device instead.
      </Note>
    </Section>
  )
}
