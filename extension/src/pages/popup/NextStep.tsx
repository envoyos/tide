/**
 * The one thing to do about where the extension stands, as a button under the words that say it.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtom } from "@effect/atom-react/Hooks"
import { Button } from "@envoyos/tide-ui/button"
import { useCallback } from "react"
import { serverOrigin } from "../../platform/Settings.ts"
import { openAtom, syncAtom } from "../atoms.ts"
import type { NextStep as Step } from "../Wording.ts"

const LABELS = { connect: "Connect in tide", open: "Open tide", upload: "Try now" } as const

const PATHS = { connect: "/settings/extension", open: "" } as const

/**
 * Nothing when there is nothing to do, or when tide's address isn't known yet.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function NextStep({ step, serverUrl }: { readonly step: Step; readonly serverUrl: string }) {
  const [synced, sync] = useAtom(syncAtom)
  const [, open] = useAtom(openAtom)
  const origin = serverOrigin(serverUrl)

  const act = useCallback(() => {
    if (step === "upload") sync()
    else if (step !== null && origin !== undefined) open({ url: origin + PATHS[step] })
  }, [open, origin, step, sync])

  if (step === null || (step !== "upload" && origin === undefined)) return null
  return (
    <Button variant="secondary" size="sm" className="mt-1 self-start" disabled={synced.waiting} onClick={act}>
      {step === "upload" && synced.waiting ? "Trying" : LABELS[step]}
    </Button>
  )
}
