import { useAtom, useAtomValue } from "@effect/atom-react/Hooks"
import { Button } from "@envoyos/tide-ui/button"
import { Lockup } from "@envoyos/tide-ui/tide/logo"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useEffect } from "react"
import { needsPairing } from "../../protocol/Status.ts"
import { changeSettingsAtom, pageAtom, repairingAtom } from "../atoms.ts"
import { installation } from "../Installation.ts"
import { Connect } from "../popup/Connect.tsx"
import { Problem } from "../Problem.tsx"
import { Download } from "./Download.tsx"
import { Section, SettingSwitch, SwitchRow } from "./Section.tsx"
import { Storage } from "./Storage.tsx"

export function Options() {
  const page = useAtomValue(pageAtom)
  const [changed, change] = useAtom(changeSettingsAtom("capture"))
  const [repairing, setRepairing] = useAtom(repairingAtom)
  const repair = useCallback(() => setRepairing((now) => !now), [setRepairing])

  const ready = Option.getOrNull(AsyncResult.value(page))
  const shown = ready !== null
  // The popup's download button opens this page at `#download`: it is scrolled to once it has rendered.
  useEffect(() => {
    if (shown && location.hash === "#download") document.getElementById("download")?.scrollIntoView()
  }, [shown])

  if (ready === null) {
    return (
      <main className="mx-auto min-h-screen max-w-xl bg-bg px-4 py-10 text-fg">
        <Problem result={page} />
      </main>
    )
  }
  const { read: { status }, settings } = ready
  const unpaired = needsPairing(status)
  const identity = installation(!status.offline && status.identity ? settings.serverUrl : null)

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-8 bg-bg px-4 py-10 text-fg">
      <header>
        <Lockup size="md" />
      </header>

      <Section title="Connection">
        {identity && (
          <a className="text-sm font-medium hover:underline" href={identity.origin} target="_blank" rel="noreferrer">
            {identity.app} on {identity.name}
          </a>
        )}
        {status.identity !== null && (
          <p className="text-sm">
            Connected as {status.identity.deviceName} for {status.identity.userName}.
          </p>
        )}
        {(unpaired || repairing) && <Connect serverUrl={settings.serverUrl} />}
        {!unpaired && (
          <div>
            <Button variant="secondary" size="sm" onClick={repair}>{repairing ? "Cancel" : "Connect again"}</Button>
          </div>
        )}
      </Section>

      <Section title="Capture">
        <SwitchRow label="What you do on X" detail="Posts on screen, clicks, pages and videos.">
          <SettingSwitch settings={settings} name="captureInterface" onChange={change} />
        </SwitchRow>
        <SwitchRow label="Analytics pages" detail="Your figures when you open X's analytics.">
          <SettingSwitch settings={settings} name="captureAnalytics" onChange={change} />
        </SwitchRow>
        <SwitchRow label="Pause" detail="Capture nothing.">
          <SettingSwitch settings={settings} name="paused" onChange={change} />
        </SwitchRow>
        <Problem title="That change wasn't saved" result={changed} />
      </Section>

      <Storage settings={settings} status={status} />

      <Download status={status} />

      <p className="text-[13px] text-fg-muted">
        Never captured: messages, chat, passwords, tokens, cookies, settings, sign-in or payments. Requests to X that
        tide doesn't read are reported by name and page only, never what they hold, so tide notices when X renames one.
      </p>
    </main>
  )
}
