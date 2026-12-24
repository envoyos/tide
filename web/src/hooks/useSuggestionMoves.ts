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

/** Every move on a suggestion, as a row, the calendar, a person's page or Ask offers them. */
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
 * The one place a suggestion moves: each move shows at once, is rolled back if the server refuses, and answers with a
 * light buzz and a toast, with Undo where a move has one. A failure buzzes and says what is back where it was.
 */
export function useSuggestionMoves(suggestion: Suggestion, account: Account, timeZone: string): SuggestionMoves {
  const { id } = suggestion
  const haptic = useHaptics()
  const format = useFormat()
  const move = useIsolatedWrite(useCallback(() => moveSuggestionAtom(account.id), [account.id]))

  const run = useCallback(async (next: SuggestionMove) => {
    const exit = await move(next)
    if (Exit.isSuccess(exit)) {
      haptic("light")
      return exit.value
    }
    haptic("error")
    toast.error({
      title: FAILED[next._tag],
      description: `${KEPT_AS_IT_WAS[next._tag] ?? "It's back where it was."} ${AGAIN}`
    })
    return undefined
  }, [haptic, move])

  return useMemo(() => {
    const restore = async () => {
      if (await run({ _tag: "Restore", id }) !== undefined) toast.success({ title: "Back where it was" })
    }
    const unschedule = async () => {
      if (await run({ _tag: "Unschedule", id }) !== undefined) toast.success({ title: "Back in the tray" })
    }
    const rejectPost = async (postId: XPostId | null) => {
      if (await run({ _tag: "RejectPost", id, postId }) === undefined) return
      toast.success({ title: postId === null ? "Back where it was" : "Not matched" })
    }
    const notThisPost = (postId: XPostId) => ({ label: "Not this post", onAction: () => void rejectPost(postId) })

    return {
      keep: async () => {
        if (await run({ _tag: "Keep", id }) === undefined) return
        toast.success({
          title: "Kept for later",
          ...(isOriginal(suggestion.kind) ? { description: "It's in the Calendar's tray." } : {})
        })
      },
      schedule: async (at: Date) => {
        const warnings = await run({ _tag: "Schedule", id, timeZone, at: DateTime.fromDateUnsafe(at) })
        if (warnings === undefined) return false
        toast.success({
          title: `Scheduled for ${format.dateTime(at, { weekday: true })}`,
          ...(warnings.length === 0 ? {} : { description: warnings.map((warning) => warning.message).join(" ") }),
          action: { label: "Unschedule", onAction: () => void unschedule() }
        })
        return true
      },
      unschedule,
      posted: async () => {
        if (await run({ _tag: "Posted", id }) === undefined) return
        toast.success({ title: "Marked as posted", action: { label: "Undo", onAction: () => void rejectPost(null) } })
      },
      unpost: async () => {
        await rejectPost(suggestion.postedPostId)
      },
      confirmPost: async (postId: XPostId) => {
        if (await run({ _tag: "ConfirmPost", id, postId }) === undefined) return
        toast.success({ title: "Matched to your post", action: notThisPost(postId) })
      },
      rejectPost,
      skip: async (feedback: SkipFeedback) => {
        const skipped = await run({
          _tag: "Skip",
          id,
          reasons: feedback.reasons,
          ...(feedback.note === undefined ? {} : { note: feedback.note })
        })
        if (skipped === undefined) return false
        toast.success({
          title: feedback.reasons.length === 0 && feedback.note === undefined
            ? "Skipped"
            : "Skipped. Your agent will read why.",
          action: { label: "Undo", onAction: () => void restore() }
        })
        return true
      },
      restore,
      edit: async (draft: Draft) => {
        if (await run({ _tag: "Edit", id, draft }) === undefined) return false
        toast.success({ title: "Your version is saved" })
        return true
      },
      note: async (text: string) => {
        if (await run({ _tag: "Note", id, text }) === undefined) return false
        toast.success({ title: "Note saved for your agent" })
        return true
      }
    }
  }, [format, id, run, suggestion.kind, suggestion.postedPostId, timeZone])
}
