/**
 * Keeps a guest's trial open only while its grant holds.
 * @stability unstable
 * @since 0.0.1
 */
import { BrowserSession } from "@envoyos/sdk/Installation"
import { type Change, TrialSession } from "@envoyos/tide-domain/trial/Workspace"
import { Effect, Schema } from "effect"
import { useEffect, useRef, useState } from "react"

import { TrialScreen } from "./TrialScreen.tsx"

const endpoint = "/trial/workspace"

const send = (url: string, init?: RequestInit) => Effect.tryPromise((signal) => fetch(url, {
  ...init,
  credentials: "same-origin",
  cache: "no-store",
  redirect: "error",
  signal: AbortSignal.any([signal, AbortSignal.timeout(10000)])
}))

/**
 * Decodes a trial session from a server response. Fails when the body isn't JSON or doesn't match `TrialSession`.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const openTrial = (response: Response) =>
  Effect.tryPromise(() => response.json()).pipe(Effect.flatMap(Schema.decodeUnknownEffect(TrialSession)))

type Reason = "signedOut" | "guest"

// Expiry has its own timer, so the check looks only for a revoked grant: on each return to the tab, and now and then.
const CHECK_MS = 60_000
const FIRST_RETRY_MS = 1_000
const LAST_RETRY_MS = 30_000

type Session = typeof TrialSession.Type

/**
 * Rechecks the grant without reading or caching any owner data: on focus, on return to the tab, when back online and
 * every minute. Ends the trial through `close` when the session signs out, the grant changes or the trial expires. A
 * check that fails on the way is tried again with backoff, up to 30 seconds.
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
    const controller = new AbortController()
    const { signal } = controller
    let pending = false
    let retry: number | undefined
    let backoff = FIRST_RETRY_MS

    // Only the server's answer ends the trial. A check that fails on the way is tried again.
    const reconnect = () => {
      setReconnecting(true)
      window.clearTimeout(retry)
      retry = window.setTimeout(check, backoff)
      backoff = Math.min(backoff * 2, LAST_RETRY_MS)
    }

    const verify = Effect.gen(function*() {
      const response = yield* send("/auth/session")
      if (response.status === 401) return stop("signedOut")
      if (response.status === 403) return stop("guest")
      if (!response.ok) return reconnect()

      const current = yield* Effect.tryPromise(() => response.json()).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(BrowserSession))
      )

      if (
        current.actor.kind !== "guest" || !current.grant?.tester || current.grant.id !== initial.workspace.id ||
        current.installation !== initial.installation || current.actor.id !== initial.actor ||
        current.csrf !== initial.csrf ||
        current.grant.revision !== initial.grantRevision || current.grant.expires <= Date.now()
      ) return stop("guest")

      backoff = FIRST_RETRY_MS
      setReconnecting(false)
      if (!document.hidden && active.current) document.body.hidden = false
    }).pipe(
      Effect.catch(() => Effect.sync(reconnect)),
      Effect.ensuring(Effect.sync(() => {
        pending = false
      }))
    )

    function check() {
      if (document.hidden) {
        document.body.hidden = true
        return
      }

      if (pending || !active.current) return

      pending = true
      window.clearTimeout(retry)
      Effect.runFork(verify, { signal })
    }

    const expire = () => {
      const left = initial.workspace.expires - Date.now()
      if (left <= 0) return stop("guest")
      expiry = window.setTimeout(expire, Math.min(left, 2147483647))
    }

    let expiry: number | undefined
    expire()

    const timer = window.setInterval(check, CHECK_MS)
    window.addEventListener("focus", check, { signal })
    window.addEventListener("online", check, { signal })
    document.addEventListener("visibilitychange", check, { signal })
    window.addEventListener("pagehide", () => {
      document.body.hidden = true
    }, { signal })
    window.addEventListener("pageshow", check, { signal })

    return () => {
      controller.abort()
      window.clearTimeout(expiry)
      window.clearTimeout(retry)
      window.clearInterval(timer)
      document.body.hidden = false
    }
  }, [initial, close])

  const save = (change: typeof Change.Type) => {
    if (busy || !workspace.writable || !active.current) return

    setBusy(true)
    setError("")

    Effect.runFork(
      Effect.gen(function*() {
        const response = yield* send(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", "x-csrf": initial.csrf },
          body: JSON.stringify({ id: workspace.id, revision: workspace.revision, change })
        })

        if (response.status === 401) return stop("signedOut")
        if (response.status === 403) return stop("guest")
        if (response.status === 409) {
          return setError("Another tab changed these drafts. Copy your text and reload to see the latest version.")
        }
        if (response.status === 422) return setError("You can keep up to 80 drafts. Delete one before adding another.")
        if (!response.ok) return setError("Couldn’t save this draft. Check the text and time, then try again.")

        const next = yield* openTrial(response)
        if (
          next.workspace.id !== workspace.id || next.grantRevision !== initial.grantRevision ||
          next.actor !== initial.actor || next.installation !== initial.installation || next.csrf !== initial.csrf
        ) return stop("guest")

        if (active.current) setWorkspace(next.workspace)
      }).pipe(
        Effect.catch(() => Effect.sync(() => setError("Couldn’t confirm the save. Reload to check your drafts."))),
        Effect.ensuring(Effect.sync(() => setBusy(false)))
      )
    )
  }

  return <TrialScreen workspace={workspace} save={save} busy={busy} error={error} reconnecting={reconnecting} />
}
