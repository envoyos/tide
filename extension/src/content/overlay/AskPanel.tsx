import { RegistryContext } from "@effect/atom-react/RegistryContext"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { Button } from "@envoyos/tide-ui/button"
import { XIcon } from "@envoyos/tide-ui/icons"
import { DropMark } from "@envoyos/tide-ui/tide/logo"
import { useCallback, useContext, useEffect, useRef, useState } from "react"
import type { View } from "../../protocol/Overlay.ts"
import { AccountPicker } from "./AccountPicker.tsx"
import { stopAnswer } from "./Asking.ts"
import { Conversation } from "./Conversation.tsx"

export function AskPanel({ postId, view, close }: {
  readonly postId: XPostId
  readonly view: View
  /** Puts the panel out of sight; it may come back as it was, so closing stops the answer itself. */
  readonly close: () => void
}) {
  const registry = useContext(RegistryContext)
  const [id, setId] = useState(view.viewer ?? view.accounts[0]?.id)
  const account = view.accounts.find((a) => a.id === id)
  const [choosing, setChoosing] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const picker = useRef<HTMLButtonElement>(null)
  const accountId = account?.id
  const leave = useCallback(() => {
    if (accountId) stopAnswer(registry, { account: accountId, postId })
    close()
  }, [accountId, close, postId, registry])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && panel.current?.getClientRects().length) {
        event.stopPropagation()
        if (choosing) {
          setChoosing(false)
          picker.current?.focus()
        } else leave()
      }
    }
    window.addEventListener("keydown", escape, true)
    return () => window.removeEventListener("keydown", escape, true)
  }, [leave, choosing])
  return (
    <aside
      ref={panel}
      aria-label="Ask tide"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-bg text-fg shadow-2xl"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border p-3">
        <DropMark size={20} />
        <h2 className="grow text-base font-semibold">Ask tide</h2>
        {account && (
          <AccountPicker
            account={account}
            accounts={view.accounts}
            choosing={choosing}
            picker={picker}
            setChoosing={setChoosing}
            onChoose={setId}
          />
        )}
        <Button variant="ghost" size="icon-sm" onClick={leave} aria-label="Close">
          <XIcon />
        </Button>
      </header>
      {account
        ? <Conversation key={account.id} postId={postId} account={account} />
        : <p className="p-4">Add an account in tide first.</p>}
    </aside>
  )
}
