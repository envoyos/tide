/**
 * Suggestion moves that show at once, with a buzz, a toast and Undo where a move has one.
 * @stability unstable
 * @since 0.0.1
 */
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import { isOriginal } from "@envoyos/tide-domain/suggestions/Kinds"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { useHaptics } from "@envoyos/tide-ui/haptics"
import type { SkipFeedback } from "@envoyos/tide-ui/tide/suggestions/skip-dialog"
import { toast } from "@envoyos/tide-ui/toast"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import { useCallback, useMemo } from "react"

import { moveSuggestionAtom } from "../atoms/suggestions.ts"
import type { SuggestionMove } from "../lib/suggestionMoves.ts"
import { useIsolatedWrite } from "./useIsolatedWrite.ts"

const AGAIN = "Try again in a moment."

const FAILED: Readonly<Record<SuggestionMove["_tag"], string>> = {
  Keep: "Couldn't keep it",
  Schedule: "Couldn't schedule it",
  Unschedule: "Couldn't unschedule it",
  Posted: "Couldn't mark it posted",
  ConfirmPost: "Couldn't match it to your post",
  RejectPost: "Couldn't unmatch it",
  Skip: "Couldn't skip it",
  Restore: "Couldn't bring it back",
  Edit: "Couldn't save your version",
  Note: "Couldn't save your note"
}

// What stays where it was when a move fails: the draft and note for an edit or note, the suggestion otherwise.
const KEPT_AS_IT_WAS: Readonly<Partial<Record<SuggestionMove["_tag"], string>>> = {
  Edit: "Your edits are still here.",
  Note: "Your note is still here."
}

const keptAsItWas = (move: SuggestionMove) =>
  move._tag === "Skip" && (move.reasons.length > 0 || move.note !== undefined)
    ? "It's back where it was, with your reasons."
    : KEPT_AS_IT_WAS[move._tag] ?? "It's back where it was."

/**
 * Every move on a suggestion, as a row, the calendar, a person's page or Ask offers them.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SuggestionMoves {
  readonly keep: () => Promise<void>
  /** Resolves whether it was scheduled. */
  readonly schedule: (at: Date) => Promise<boolean>
  readonly unschedule: () => Promise<void>
  /** "I posted it". */
  readonly posted: () => Promise<void>
  /** "Not this post", or the undo of an "I posted it" whose post tide hasn't seen: back to its last open status. */
  readonly unpost: () => Promise<void>
  readonly confirmPost: (postId: XPostId) => Promise<void>
  readonly rejectPost: (postId: XPostId | null) => Promise<void>
  /** Resolves whether it was skipped. */
  readonly skip: (feedback: SkipFeedback) => Promise<boolean>
  /** Undoes a skip, within the week it can be. */
  readonly restore: () => Promise<void>
  readonly edit: (draft: Draft) => Promise<boolean>
  readonly note: (text: string) => Promise<boolean>
}

/**
 * Moves a suggestion, the one place that does: each move shows at once, is rolled back if the server refuses, and
 * answers with a light buzz and a toast, with Undo where a move has one. A failure buzzes and says what is back where
 * it was.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useSuggestionMoves(suggestion: Suggestion, account: Account, timeZone: string): SuggestionMoves {
  const { id } = suggestion
  const haptic = useHaptics()
  const format = useFormat()
  const move = useIsolatedWrite(useCallback(() => moveSuggestionAtom(account.id), [account.id]))

  const run = useCallback((next: SuggestionMove) =>
    move(next).then((exit) => {
      if (Exit.isSuccess(exit)) {
        haptic("light")
        return exit.value
      }

      haptic("error")
      toast.error({
        title: FAILED[next._tag],
        description: `${keptAsItWas(next)} ${AGAIN}`
      })
      return undefined
    }), [haptic, move])

  return useMemo(() => {
    const restore = () =>
      run({ _tag: "Restore", id }).then((restored) => {
        if (restored !== undefined) toast.success({ title: "Back where it was" })
      })

    const unschedule = () =>
      run({ _tag: "Unschedule", id }).then((unscheduled) => {
        if (unscheduled !== undefined) toast.success({ title: "Back in the tray" })
      })

    const rejectPost = (postId: XPostId | null) =>
      run({ _tag: "RejectPost", id, postId }).then((rejected) => {
        if (rejected !== undefined) toast.success({ title: postId === null ? "Back where it was" : "Not matched" })
      })

    const notThisPost = (postId: XPostId) => ({ label: "Not this post", onAction: () => void rejectPost(postId) })

    return {
      keep: () =>
        run({ _tag: "Keep", id }).then((kept) => {
          if (kept === undefined) return

          toast.success({
            title: "Kept for later",
            ...(isOriginal(suggestion.kind) ? { description: "It's in the Calendar's tray." } : {})
          })
        }),
      schedule: (at: Date) =>
        run({ _tag: "Schedule", id, timeZone, at: DateTime.fromDateUnsafe(at) }).then((warnings) => {
          if (warnings === undefined) return false

          toast.success({
            title: `Scheduled for ${format.dateTime(at, { weekday: true })}`,
            ...(warnings.length === 0 ? {} : { description: warnings.map((warning) => warning.message).join(" ") }),
            action: { label: "Unschedule", onAction: () => void unschedule() }
          })
          return true
        }),
      unschedule,
      posted: () =>
        run({ _tag: "Posted", id }).then((posted) => {
          if (posted === undefined) return

          toast.success({ title: "Marked as posted", action: { label: "Undo", onAction: () => void rejectPost(null) } })
        }),
      unpost: () => rejectPost(suggestion.postedPostId),
      confirmPost: (postId: XPostId) =>
        run({ _tag: "ConfirmPost", id, postId }).then((confirmed) => {
          if (confirmed === undefined) return

          toast.success({ title: "Matched to your post", action: notThisPost(postId) })
        }),
      rejectPost,
      skip: (feedback: SkipFeedback) =>
        run({
          _tag: "Skip",
          id,
          reasons: feedback.reasons,
          ...(feedback.note === undefined ? {} : { note: feedback.note })
        }).then((skipped) => {
          if (skipped === undefined) return false

          toast.success({
            title: feedback.reasons.length === 0 && feedback.note === undefined
              ? "Skipped"
              : "Skipped. Your agent will read why.",
            action: { label: "Undo", onAction: () => void restore() }
          })
          return true
        }),
      restore,
      edit: (draft: Draft) =>
        run({ _tag: "Edit", id, draft }).then((edited) => {
          if (edited === undefined) return false

          toast.success({ title: "Your version is saved" })
          return true
        }),
      note: (text: string) =>
        run({ _tag: "Note", id, text }).then((noted) => {
          if (noted === undefined) return false

          toast.success({ title: "Note saved for your agent" })
          return true
        })
    }
  }, [format, id, run, suggestion.kind, suggestion.postedPostId, timeZone])
}
