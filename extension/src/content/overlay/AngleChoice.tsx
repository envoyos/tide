import { useAtom } from "@effect/atom-react/Hooks"
import type { Angle } from "@envoyos/tide-domain/ask/Angles"
import type { ConversationId, XPostId } from "@envoyos/tide-domain/Ids"
import type { OverlayAccount } from "@envoyos/tide-domain/overlay/Overlay"
import { Button } from "@envoyos/tide-ui/button"
import { AngleCard } from "@envoyos/tide-ui/tide/ask/angle-card"
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { type FormEvent, useCallback, useMemo, useState } from "react"
import { keepAngleAtom, placeAngleAtom } from "./Asking.ts"
import { problemOf } from "./Problem.ts"

/** An angle in the panel: use it in X, keep it, or edit it first. */
export function AngleChoice({ angle, account, postId, conversationId }: {
  readonly angle: Angle
  readonly account: OverlayAccount
  readonly postId: XPostId
  readonly conversationId: ConversationId
}) {
  const key = useMemo(() => ({ conversationId, angleId: angle.id }), [angle.id, conversationId])
  const [placed, place] = useAtom(placeAngleAtom(key))
  const [keeping, keep] = useAtom(keepAngleAtom(key))
  const [edited, setEdited] = useState<Angle | null>(null)
  const [editing, setEditing] = useState(false)
  const ref = useMemo(() => ({ ...account, avatarUrl: account.avatarUrl ?? null }), [account])
  const shown = edited ?? angle
  const busy = placed.waiting || keeping.waiting
  const kept = AsyncResult.isSuccess(keeping) && !keeping.waiting
  const status = [
    problemOf(placed) ?? Option.getOrNull(AsyncResult.value(placed)),
    problemOf(keeping)
  ].filter(Boolean).join(" ")
  const edit = useCallback(() => setEditing(true), [])
  const save = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parts = new FormData(event.currentTarget).getAll("text").map((value) => String(value).trim())
    if (!parts[0] || parts.includes("")) return
    setEdited({ ...angle, text: parts[0], ...(angle.parts ? { parts } : {}) })
    setEditing(false)
  }, [angle])
  const onUse = useCallback(() => {
    if (!isPrivatePage(location.pathname)) place({ account: account.id, postId, angle: shown, edited })
  }, [account.id, edited, place, postId, shown])
  const onKeep = useCallback(() => {
    if (isPrivatePage(location.pathname)) return
    // What was said about using it is over.
    place(Atom.Reset)
    keep({ account: account.id, edited })
  }, [account.id, edited, keep, place])
  if (editing) {
    return (
      <form className="grid gap-2" onSubmit={save}>
        {(shown.parts ?? [shown.text]).map((text, i) => (
          <textarea
            // The fixed slots are edited in place and never reordered.
            // oxlint-disable-next-line react/no-array-index-key
            key={`${shown.id}:${i}`}
            required
            className="min-h-24 rounded-xl bg-field p-3"
            name="text"
            defaultValue={text}
            maxLength={4000}
            aria-label={`Edit part ${i + 1}`}
          />
        ))}
        <Button size="sm" type="submit">Done</Button>
      </form>
    )
  }
  return (
    <div>
      <AngleCard
        size="compact"
        angle={shown}
        account={ref}
        kept={kept}
        busy={busy}
        onUse={onUse}
        onKeep={onKeep}
        {...(kept ? {} : { onEdit: edit })}
      />
      {status && <output className="mt-2 text-sm text-fg-muted">{status}</output>}
    </div>
  )
}
