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
import { ChoiceSelect } from "@envoyos/tide-ui/choice-select"
import { numbers } from "@envoyos/tide-ui/format"
import { Trash2Icon } from "@envoyos/tide-ui/icons"
import { useCallback, useState } from "react"
import { ARCHIVE_LIMIT_BYTES } from "../../archive/Archive.ts"
import type { KeepLocal, Settings } from "../../platform/Settings.ts"
import type { Status } from "../../protocol/Status.ts"
import { changeSettingsAtom, clearAtom } from "../atoms.ts"
import { CaptureProblem, Problem } from "../Problem.tsx"
import { Section, SettingSwitch, SwitchRow } from "./Section.tsx"

const KEEP: ReadonlyArray<readonly [KeepLocal, string]> = [
  ["off", "Don't keep"],
  ["1d", "1 day"],
  ["7d", "7 days"],
  ["30d", "30 days"]
]

const CLEAR_ICON = <Trash2Icon />

/** Offline mode, how long captures stay on this computer, and what they take up. */
export function Storage({ settings, status }: { readonly settings: Settings; readonly status: Status }) {
  const [changed, change] = useAtom(changeSettingsAtom("storage"))
  const [cleared, startClear] = useAtom(clearAtom)
  const [confirming, setConfirming] = useState(false)

  const keep = useCallback((keepLocal: KeepLocal) => change({ keepLocal }), [change])

  const confirm = useCallback(() => setConfirming(true), [])
  const clear = useCallback(() => startClear(), [startClear])

  return (
    <Section title="On this computer">
      <CaptureProblem reason={status.captureFailure} />
      <SwitchRow label="Offline" detail="Upload nothing. Keep every capture here until cleared.">
        <SettingSwitch settings={settings} name="offline" onChange={change} />
      </SwitchRow>
      <div className="flex items-center justify-between gap-4">
        <span className="flex flex-col">
          <span className="text-sm font-medium">Keep captures here</span>
          <span className="text-[13px] text-fg-muted">
            Uploads stay in tide anyway. Up to {numbers.bytes(ARCHIVE_LIMIT_BYTES)}, the oldest go first.
          </span>
        </span>
        <ChoiceSelect
          label="Keep captures here"
          value={settings.keepLocal}
          choices={KEEP}
          onChange={keep}
          disabled={settings.offline}
          className="shrink-0"
        />
      </div>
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
