/**
 * The dialog that says how to run an agent cycle.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@envoyos/tide-ui/dialog"
import { parseClockValue } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { CopyField } from "@envoyos/tide-ui/tide/settings/copy-field"
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { settingsAtom } from "../../../atoms/settings.ts"
import { useNow } from "../../../hooks/useNow.ts"
import { nextCycleTime } from "../model/cycles.ts"

const COMMAND = "/tide-cycle"

/**
 * Shows how to run a cycle: the server can't start the owner's T3 Code, so this says where to type the command and when
 * the next automation runs. The next time is left out while settings load or when no cycle times are set.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function RunCycleDialog(
  { open, onOpenChange }: { readonly open: boolean; readonly onOpenChange: (open: boolean) => void }
) {
  const settings = useAtomValue(settingsAtom)
  const now = useNow(60_000)
  const format = useFormat()

  const time = AsyncResult.isSuccess(settings)
    ? nextCycleTime(settings.value.agent.cycleTimes, new Date(now), settings.value.timeZone)
    : null
  const minutes = time === null ? undefined : parseClockValue(time)
  const next = minutes === undefined ? null : format.clock(minutes)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(440px,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>Run a cycle</DialogTitle>
          <DialogDescription>
            Cycles run in T3 Code. Run <code className="font-mono text-[13px]">{COMMAND}</code> there
            {next === null ? "." : `, or wait for the next automation at ${next}.`}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <CopyField value={COMMAND} label="the command" />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
