/**
 * Keeps a guest's trial open only while its grant holds.
 * @stability unstable
 * @since 0.0.1
 */
import { TrialEnded, TrialSignedOut } from "@envoyos/tide-domain/trial/TrialApi"
import type { Change } from "@envoyos/tide-domain/trial/Workspace"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { useEffect, useRef, useState } from "react"

import { type Checked, revalidate } from "../../../lib/session/revalidation.ts"
import { readSession, saveDraft, type Session } from "../api/trial.ts"
import { saveProblem } from "../model/problems.ts"
import { TrialScreen } from "./TrialScreen.tsx"

type Reason = "signedOut" | "guest"

// Expiry has its own timer, so the check looks only for a revoked grant: on each return to the tab, and now and then.
const CHECK_EVERY = Duration.minutes(1)

/**
 * Rechecks the grant without reading or caching any owner data: whenever the guest comes back to the tab, and every
 * minute. Ends the trial through `close` when the session signs out, the grant changes or the trial expires.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TrialBoundary({ initial, close }: { initial: Session; close: (reason: Reason) => void }) {
  const [workspace, setWorkspace] = useState(initial.workspace)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [reconnecting, setReconnecting] = useState(false)
  const active = useRef(true)

  const stop = (reason: Reason) => {
    if (!active.current) return
    active.current = false
    document.title = "Tide"
    close(reason)
  }

  useEffect(() => {
    const over = (reason: Reason): Checked => {
      stop(reason)
      return "over"
    }

    const check = readSession.pipe(
      Effect.map((current): Checked => {
        if (
          current.actor.kind !== "guest" || !current.grant?.tester || current.grant.id !== initial.workspace.id ||
          current.installation !== initial.installation || current.actor.id !== initial.actor ||
          current.csrf !== initial.csrf ||
          current.grant.revision !== initial.grantRevision || current.grant.expires <= Date.now()
        ) return over("guest")

        return "current"
      }),
      // Only the server's answer ends the trial.
      Effect.catch((failure) =>
        Effect.sync(() =>
          failure._tag === "Unauthorized"
            ? over("signedOut")
            : failure._tag === "Forbidden"
            ? over("guest")
            : "unanswered"
        )
      ),
      Effect.tap((checked) => Effect.sync(() => setReconnecting(checked === "unanswered")))
    )

    const expiry = Effect.suspend(() => Effect.sleep(Math.max(0, initial.workspace.expires - Date.now()))).pipe(
      Effect.andThen(Effect.sync(() => stop("guest")))
    )

    const controller = new AbortController()
    Effect.runFork(Effect.raceFirst(revalidate(check, { every: CHECK_EVERY }), expiry), { signal: controller.signal })

    return () => {
      controller.abort()
      document.body.hidden = false
    }
  }, [initial, close])

  const save = (change: typeof Change.Type) => {
    if (busy || !workspace.writable || !active.current) return

    setBusy(true)
    setError("")

    Effect.runFork(
      saveDraft(initial.csrf, { id: workspace.id, revision: workspace.revision, change }).pipe(
        Effect.match({
          onSuccess: (next) => {
            if (
              next.workspace.id !== workspace.id || next.grantRevision !== initial.grantRevision ||
              next.actor !== initial.actor || next.installation !== initial.installation || next.csrf !== initial.csrf
            ) return stop("guest")

            if (active.current) setWorkspace(next.workspace)
          },
          onFailure: (failure) => {
            if (failure instanceof TrialSignedOut) return stop("signedOut")
            if (failure instanceof TrialEnded) return stop("guest")
            setError(saveProblem(failure))
          }
        }),
        Effect.ensuring(Effect.sync(() => setBusy(false)))
      )
    )
  }

  return <TrialScreen workspace={workspace} save={save} busy={busy} error={error} reconnecting={reconnecting} />
}
