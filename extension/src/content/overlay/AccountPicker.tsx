import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { OverlayAccount } from "@envoyos/tide-domain/overlay/Overlay"
import { CheckIcon, ChevronDownIcon } from "@envoyos/tide-ui/icons"
import { type RefObject, useState } from "react"

/** The account that asks, and the others to choose from. The panel owns whether it is open: Escape closes it first. */
export function AccountPicker({ account, accounts, choosing, picker, setChoosing, onChoose }: {
  readonly account: OverlayAccount
  readonly accounts: ReadonlyArray<OverlayAccount>
  readonly choosing: boolean
  readonly picker: RefObject<HTMLButtonElement | null>
  readonly setChoosing: (choosing: boolean) => void
  readonly onChoose: (id: AccountId) => void
}) {
  return (
    <div
      className="relative max-w-[56%]"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setChoosing(false)
      }}
    >
      <button
        type="button"
        ref={picker}
        aria-label={`Ask as @${account.handle}`}
        aria-expanded={choosing}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-field py-1 pr-2 pl-1 text-sm font-medium hover:bg-hover focus-ring"
        onClick={() => setChoosing(!choosing)}
      >
        <AccountIcon account={account} />
        <span className="truncate">@{account.handle}</span>
        <ChevronDownIcon className="size-3.5 shrink-0 text-fg-muted" />
      </button>
      {choosing && (
        <div
          role="group"
          aria-label="Choose account"
          className="absolute top-full right-0 z-10 mt-2 max-h-56 w-52 overflow-auto rounded-xl border border-border bg-bg p-1 shadow-menu"
        >
          <p className="px-2 py-1.5 text-xs text-fg-muted">Ask as</p>
          {accounts.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={option.id === account.id}
              className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-hover focus-ring"
              onClick={() => {
                onChoose(option.id)
                setChoosing(false)
                picker.current?.focus()
              }}
            >
              <AccountIcon account={option} />
              <span className="truncate">@{option.handle}</span>
              {option.id === account.id && <CheckIcon className="ml-auto size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function AccountIcon({ account }: { readonly account: OverlayAccount }) {
  const [failed, setFailed] = useState<string>()
  const src = account.avatarUrl
  if (src && src !== failed && src.startsWith("https://pbs.twimg.com/profile_images/")) {
    return <img alt="" className="size-6 shrink-0 rounded-full" src={src} onError={() => setFailed(src)} />
  }

  return (
    <span
      aria-hidden="true"
      className="grid size-6 shrink-0 place-items-center rounded-full bg-bg-3 text-xs font-semibold border-2"
      style={{ borderColor: account.colour }}
    >
      {account.handle.slice(0, 1).toUpperCase()}
    </span>
  )
}
