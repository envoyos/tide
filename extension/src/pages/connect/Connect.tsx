/**
 * Connects the extension to the tide that opened this page. Any site can open it, so it names the address and does
 * nothing before the person presses Connect. Their press is also what lets the browser ask to reach that address.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtom, useAtomValue } from "@effect/atom-react/Hooks"
import { Alert } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { Lockup } from "@envoyos/tide-ui/tide/logo"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ReactNode, useCallback } from "react"
import { needsPairing } from "../../protocol/Status.ts"
import { openAtom, pageAtom, pairAtom } from "../atoms.ts"
import { Problem } from "../Problem.tsx"
import { refusalOf } from "../Refusal.ts"
import type { Invitation } from "./Invitation.ts"

function Card({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-bg p-4 text-fg">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl p-6 shadow-hairline">
        <Lockup size="sm" />
        <h1 className="text-lg font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  )
}

/**
 * The page's one card: what connects to what, then how it went.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Connect({ invitation }: { readonly invitation: Invitation | null }) {
  const [paired, pair] = useAtom(pairAtom)
  const page = Option.getOrNull(AsyncResult.value(useAtomValue(pageAtom)))
  const [, open] = useAtom(openAtom)

  const connect = useCallback(() => {
    if (invitation !== null) pair(invitation)
  }, [invitation, pair])
  const openX = useCallback(() => open({ url: "https://x.com/home" }), [open])
  const close = useCallback(() => window.close(), [])

  if (invitation === null) {
    return (
      <Card title="Connect from tide">
        <p className="text-sm text-fg-muted">In tide, open Settings, Extension and press Connect.</p>
      </Card>
    )
  }

  const host = new URL(invitation.serverUrl).host
  const refusal = AsyncResult.isSuccess(paired) && !paired.waiting ? refusalOf(paired.value) : null
  if (AsyncResult.isSuccess(paired) && paired.value === "paired") {
    return (
      <Card title={`Connected to ${host}`}>
        <p className="text-sm text-fg-muted">Browse X as usual. What loads there shows up in tide.</p>
        <div className="flex gap-2">
          <Button variant="accent" onClick={openX}>Open X</Button>
          <Button variant="ghost" onClick={close}>Done</Button>
        </div>
      </Card>
    )
  }

  // A site that isn't theirs could ask for their captures: a change of address is said out loud.
  const other = page !== null && !needsPairing(page.read.status) && page.settings.serverUrl !== invitation.serverUrl
    ? new URL(page.settings.serverUrl).host
    : null
  return (
    <Card title={`Connect to ${host}?`}>
      <p className="text-sm text-fg-muted">
        {other === null
          ? "What X loads while you browse goes to this address. Only connect to your own tide."
          : `This browser sends to ${other} now. After this, it sends to ${host} instead.`}
      </p>
      {refusal !== null && <Alert tone={refusal.tone}>{refusal.message}</Alert>}
      <Problem title="Connecting didn't finish" result={paired} />
      <Button variant="accent" disabled={paired.waiting} onClick={connect}>
        {paired.waiting ? "Connecting" : "Connect"}
      </Button>
    </Card>
  )
}
