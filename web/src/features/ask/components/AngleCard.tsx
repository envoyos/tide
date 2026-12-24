/**
 * An angle card in an Ask turn, with the moves that keep it, open it on X or edit it.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomSet } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { type Angle, draftOfAngle } from "@envoyos/tide-domain/ask/Angles"
import type { Subject } from "@envoyos/tide-domain/ask/Conversation"
import type { ConversationId } from "@envoyos/tide-domain/Ids"
import { openInX } from "@envoyos/tide-domain/notifications/Messages"
import { type Draft, textOf } from "@envoyos/tide-domain/suggestions/Draft"
import { isOriginal } from "@envoyos/tide-domain/suggestions/Kinds"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { postLimit } from "@envoyos/tide-domain/text/PostLength"
import { useHaptics } from "@envoyos/tide-ui/haptics"
import { AngleCard as AngleCardView } from "@envoyos/tide-ui/tide/ask/angle-card"
import { toast } from "@envoyos/tide-ui/toast"
import { useNavigate } from "@tanstack/react-router"
import * as Cause from "effect/Cause"
import * as Exit from "effect/Exit"
import * as Option from "effect/Option"
import { useCallback, useState } from "react"

import { askSheetAtom } from "../../../atoms/askSheet.ts"
import { moveSuggestionAtom } from "../../../atoms/suggestions.ts"
import { SuggestionEditor } from "../../../components/DraftEditor.tsx"
import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { keepAngleAtom } from "../atoms/ask.ts"

const NOT_KEPT = "Keep needs the post captured: open it in X while the extension runs. Use copies the words."

/**
 * One angle Ask showed, with its moves: Use keeps it and opens X with it in a new tab, Keep keeps it for Home, and Edit
 * opens the editor, then keeps the owner's version.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AngleCard({ angle, conversation, account, subject }: {
  readonly angle: Angle
  readonly conversation: ConversationId
  readonly account: Account
  /** What the conversation is about: an answer to pasted text or a screenshot can't be kept. */
  readonly subject: Subject | null
}) {
  // The server keeps a reply or a quote only to a post tide captured; pasted text and screenshots aren't one.
  const keepable = !((angle.kind === "reply" || angle.kind === "quote") &&
    (subject?._tag === "Text" || subject?._tag === "Screenshot"))
  const ref = useAccountRef(account)
  const keepAngle = useIsolatedWrite(keepAngleAtom)
  const move = useIsolatedWrite(useCallback(() => moveSuggestionAtom(account.id), [account.id]))
  const navigate = useNavigate()
  const setSheet = useAtomSet(askSheetAtom)
  const openSuggestions = useCallback(() => {
    setSheet(null)
    void navigate({ to: "/suggestions" })
  }, [navigate, setSheet])
  const openCalendar = useCallback(() => {
    setSheet(null)
    void navigate({ to: "/calendar" })
  }, [navigate, setSheet])
  const haptic = useHaptics()
  const [kept, setKept] = useState<Suggestion | null>(null)
  const [edited, setEdited] = useState<Draft | null>(null)
  // The draft the editor shows: reopened with the owner's words when saving them failed, so they aren't lost.
  const [editing, setEditing] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)

  const keep = useCallback((open: boolean, own: Draft | null) => {
    // Opened before the request, or the browser blocks a tab opened after it.
    const tab = open ? window.open("about:blank", "_blank") : null
    setBusy(true)

    return keepAngle({
      conversation,
      angle: angle.id,
      open,
      account: account.id,
      ...(own === null ? {} : { edited: own })
    }).then((exit) => {
      setBusy(false)
      if (Exit.isSuccess(exit)) {
        haptic("success")
        setKept(exit.value.suggestion)
        if (own !== null) setEdited(own)
        if (tab !== null && exit.value.intentUrl !== null) {
          tab.opener = null
          tab.location.href = exit.value.intentUrl
        } else tab?.close()
        if (!open) {
          toast.success(
            isOriginal(exit.value.suggestion.kind) ?
              {
                title: "Kept",
                description: "It's in the Calendar's tray.",
                action: { label: "Open Calendar", onAction: openCalendar }
              } :
              {
                title: "Kept",
                description: "Your reply is in Suggestions.",
                action: { label: "Open Suggestions", onAction: openSuggestions }
              }
          )
        }

        return
      }

      tab?.close()
      haptic("error")
      if (own !== null) setEditing(own)
      const error = Cause.findErrorOption(exit.cause)
      const taken = Option.isSome(error) && error.value._tag === "Conflict" && error.value.reason === "openTarget"
      if (taken) {
        toast.error({
          title: "You already have a reply to this post",
          description: "It's waiting in Suggestions. Post or skip that one first.",
          action: { label: "Open Suggestions", onAction: openSuggestions }
        })
      } else toast.error({ title: "That angle wasn't kept", description: "Try again in a moment." })
    })
  }, [account.id, angle.id, conversation, haptic, keepAngle, openCalendar, openSuggestions])

  // Not keepable: Use copies the words to paste under the post on X, and an edit stays here.
  const copy = useCallback(() => {
    const text = textOf(edited ?? draftOfAngle(angle))
    // `navigator.clipboard` is missing outside secure contexts; starting the chain first catches that throw too.
    return Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(
      () => toast.success({ title: "Copied", description: "Paste it under their post on X." }),
      () => toast.error({ title: "Couldn't copy it", description: "Select the text and copy it yourself." })
    )
  }, [angle, edited])

  // Once kept, the suggestion is the record: Use opens it, and an edit changes it.
  const use = useCallback(() => {
    if (!keepable) return void copy()
    if (kept === null) return void keep(true, edited)

    const url = openInX({ kind: kept.kind, draft: effectiveDraft(kept), targetPostId: kept.targetPostId })
    if (url !== null) window.open(url, "_blank", "noopener,noreferrer")
  }, [copy, edited, keep, keepable, kept])
  const keepIt = useCallback(() => keep(false, edited), [edited, keep])
  const edit = useCallback(() => setEditing(edited ?? draftOfAngle(angle)), [angle, edited])
  const cancel = useCallback(() => setEditing(null), [])
  const save = useCallback((draft: Draft) => {
    if (!keepable || kept === null) {
      setEditing(null)
      if (!keepable) {
        setEdited(draft)

        return true
      }

      // A keep that fails opens the editor again on the draft.
      return keep(false, draft).then(() => true)
    }

    // The editor stays open on the edits until the server has them.
    return move({ _tag: "Edit", id: kept.id, draft }).then((exit) => {
      if (Exit.isFailure(exit)) {
        toast.error({ title: "That edit wasn't saved", description: "Try again in a moment." })

        return false
      }

      setEditing(null)
      setEdited(draft)
      toast.success({ title: "Edit saved" })

      return true
    })
  }, [keep, keepable, kept, move])

  return (
    <>
      <AngleCardView
        angle={angle}
        account={ref}
        onUse={use}
        {...(keepable ? { onKeep: keepIt } : { keepNote: NOT_KEPT })}
        onEdit={edit}
        kept={kept !== null}
        edited={edited}
        busy={busy}
      />
      {editing !== null ?
        (
          <SuggestionEditor
            kind={editing.kind}
            draft={editing}
            limit={postLimit(ref.verified ?? false)}
            onSave={save}
            onCancel={cancel}
            presentation="dialog"
          />
        ) :
        null}
    </>
  )
}
