import { useAtom } from "@effect/atom-react/Hooks"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@envoyos/tide-ui/alert-dialog"
import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { numbers } from "@envoyos/tide-ui/format"
import { NativeSelect, NativeSelectOption } from "@envoyos/tide-ui/native-select"
import { Trash2Icon } from "lucide-react"
import { type ChangeEvent, useCallback, useState } from "react"
import { ARCHIVE_LIMIT_BYTES } from "../../archive/Archive.ts"
import type { KeepLocal, Settings } from "../../platform/Settings.ts"
import type { Status } from "../../protocol/Status.ts"
import { changeSettingsAtom, clearAtom } from "../atoms.ts"
import { CaptureProblem, Problem } from "../Problem.tsx"
import { Section, SettingSwitch, SwitchRow } from "./Section.tsx"

const KEEP: ReadonlyArray<{ readonly value: KeepLocal; readonly label: string }> = [
  { value: "off", label: "Don't keep" },
  { value: "1d", label: "1 day" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" }
]

const CLEAR_ICON = <Trash2Icon />

const isKeepLocal = (value: string): value is KeepLocal => KEEP.some((keep) => keep.value === value)

/** Offline mode, how long captures stay on this computer, and what they take up. */
export function Storage({ settings, status }: { readonly settings: Settings; readonly status: Status }) {
  const [changed, change] = useAtom(changeSettingsAtom("storage"))
  const [cleared, startClear] = useAtom(clearAtom)
  const [confirming, setConfirming] = useState(false)

  const keep = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
    if (isKeepLocal(event.target.value)) change({ keepLocal: event.target.value })
  }, [change])

  const confirm = useCallback(() => setConfirming(true), [])
  const clear = useCallback(() => startClear(), [startClear])

  return (
    <Section title="On this computer">
      <CaptureProblem reason={status.captureFailure} />
      <SwitchRow label="Offline" detail="Upload nothing. Keep every capture here until cleared.">
        <SettingSwitch settings={settings} name="offline" onChange={change} />
      </SwitchRow>
      <Field>
        <FieldLabel>Keep captures here</FieldLabel>
        <NativeSelect value={settings.keepLocal} onChange={keep} disabled={settings.offline}>
          {KEEP.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription>
          Off by default: uploads are kept in Tide. Up to {numbers.bytes(ARCHIVE_LIMIT_BYTES)}, the oldest go first.
        </FieldDescription>
      </Field>
      <Problem title="That change wasn't saved" result={changed} />
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm">
          {numbers.number(status.kept.records)} captures,{" "}
          <span className="text-fg-muted">{numbers.bytes(status.kept.bytes)}</span>
        </p>
        <Button
          variant="danger-soft"
          size="sm"
          disabled={cleared.waiting || status.kept.records === 0}
          onClick={confirm}
        >
          Clear
        </Button>
      </div>
      <Problem title="Nothing was cleared" result={cleared} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader icon={CLEAR_ICON}>
            <AlertDialogTitle>Clear captures kept here?</AlertDialogTitle>
            <AlertDialogDescription>
              {numbers.number(status.kept.records)} captures go from this computer. What already uploaded stays in tide.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={clear}>Clear</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  )
}
