import { useAtomValue } from "@effect/atom-react/Hooks"
import { Badge } from "@envoyos/tide-ui/badge"
import { numbers } from "@envoyos/tide-ui/format"
import { TriangleAlertIcon } from "@envoyos/tide-ui/icons"
import { Lockup } from "@envoyos/tide-ui/tide/logo"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useState } from "react"
import { allOf } from "../../protocol/Counts.ts"
import { needsPairing, type Status } from "../../protocol/Status.ts"
import { pageAtom, repairingAtom } from "../atoms.ts"
import { installation } from "../Installation.ts"
import { CaptureProblem, Problem } from "../Problem.tsx"
import { driftOf, stateOf, whenOf } from "../Wording.ts"
import { Accounts } from "./Accounts.tsx"
import { Activity } from "./Activity.tsx"
import { Connect } from "./Connect.tsx"
import { Figures } from "./Figures.tsx"
import { Footer } from "./Footer.tsx"
import { NextStep } from "./NextStep.tsx"
import { OverlaySwitches } from "./OverlaySwitches.tsx"

// What happens to captures, in a sentence: kept here while offline, else what waits and when the last upload was.
const uploadsOf = (status: Status, now: number): string => {
  const kept = `${numbers.number(status.kept.records)} captures kept here, ${numbers.bytes(status.kept.bytes)}.`
  if (status.offline) return kept
  const waiting = status.queued.records === 0
    ? "Nothing waiting to upload."
    : `${numbers.number(status.queued.records)} waiting to upload.`
  const setAside = status.setAside === 0
    ? ""
    : ` ${numbers.number(status.setAside)} set aside after failing; Upload now sends them again.`
  const last = status.lastUpload === null ? "" : ` Last upload ${whenOf(status.lastUpload.at, now)}.`
  return `${waiting}${setAside}${last}`
}

export function Popup() {
  const page = useAtomValue(pageAtom)
  const repairing = useAtomValue(repairingAtom)
  // The X account whose numbers show: `undefined` for all of them.
  const [selected, setSelected] = useState<string | null | undefined>(undefined)

  const ready = Option.getOrNull(AsyncResult.value(page))
  if (ready === null) {
    return (
      <main className="h-[520px] w-[380px] max-w-full bg-bg p-4 text-fg">
        <Problem result={page} />
      </main>
    )
  }
  const { read: { now, status }, settings } = ready

  const state = stateOf(status, now, navigator.onLine)
  const account = status.today.find((today) => today.viewerId === selected)
  const shown = account ?? allOf(status.today)
  const connected = status.connection !== "none"
  const pairing = repairing || (needsPairing(status) && !status.offline)
  const drift = driftOf(shown.counts)
  const identity = installation(!status.offline && status.identity ? settings.serverUrl : null)

  return (
    <main className="flex w-[380px] max-w-full flex-col gap-4 bg-bg p-4 text-fg">
      <CaptureProblem reason={status.captureFailure} />

      <header className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <Lockup size="sm" />
          <Badge tone={state.tone} dot={state.tone === "live" ? "pulse" : true}>{state.label}</Badge>
        </div>
        {identity && <p className="truncate text-xs text-fg-muted">{identity.app} on {identity.name}</p>}
        {state.detail !== null && <p className="text-[13px] text-fg-muted">{state.detail}</p>}
        <NextStep step={state.next} serverUrl={settings.serverUrl} />
      </header>

      {pairing && (
        <section aria-labelledby="connect-heading" className="flex flex-col gap-3 rounded-xl p-4 shadow-hairline">
          <h2 id="connect-heading" className="text-[15px] font-semibold">Use a code</h2>
          <Connect serverUrl={settings.serverUrl} />
        </section>
      )}

      <Accounts
        accounts={status.today}
        selected={account === undefined ? undefined : selected}
        onSelect={setSelected}
      />

      <Figures counts={shown.counts} />
      {shown.counts.records === 0 && (
        <p className="-mt-2 text-[13px] text-fg-muted">
          Browse X and counts appear here.
        </p>
      )}

      {drift !== null && (
        <output className="-mt-2 flex gap-2 text-[13px] leading-[18px] text-fg-muted">
          <TriangleAlertIcon aria-hidden="true" className="mt-px size-4 shrink-0 text-warning" />
          {drift}
        </output>
      )}

      <Activity lastHour={shown.lastHour} now={now} />

      <p className="text-[13px] text-fg-muted">{uploadsOf(status, now)}</p>

      {connected && <OverlaySwitches overlay={settings.overlay} offline={settings.offline} />}

      <Footer settings={settings} connected={connected} identity={identity} />
    </main>
  )
}
