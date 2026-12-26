import { type KeyboardEvent, type RefObject, useCallback } from "react"

import { addDays } from "date-fns"

import { focusLater } from "./focus-later.ts"
import { atMinutes, minutesOfDay, SNAP_MINUTES } from "./layout.ts"
import { dayKey } from "./period.ts"
import type { BlockPost } from "./post-block.tsx"

const ALT_MOVES: Readonly<Record<string, number>> = {
  ArrowUp: -SNAP_MINUTES,
  ArrowDown: SNAP_MINUTES,
  ArrowLeft: -1440,
  ArrowRight: 1440
}

export interface BlockKeysInput {
  readonly days: ReadonlyArray<Date>
  readonly dayStartHour: number
  readonly dayEndHour: number
  readonly columnsRef: RefObject<HTMLElement | null>
  readonly onOpen: (id: string) => void
  readonly onMove: (post: BlockPost, at: Date) => void
  readonly onUnschedule: (id: string) => void
  /** Shows the day a post moved to, off screen until then. */
  readonly onReveal: (date: Date) => void
}

/** A focused post's keys: Enter opens it, Delete sends it back to the tray, Alt and an arrow moves it. */
export function useBlockKeys(input: BlockKeysInput) {
  const { columnsRef, dayEndHour, dayStartHour, days, onMove, onOpen, onReveal, onUnschedule } = input
  return useCallback((event: KeyboardEvent<HTMLElement>, post: BlockPost) => {
    if (event.key === "Enter") return onOpen(post.id)
    if (post.state !== "scheduled") return
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      onUnschedule(post.id)
      return
    }
    if (!event.altKey) return
    const minutes = ALT_MOVES[event.key]
    if (minutes === undefined) return
    event.preventDefault()
    event.stopPropagation()
    const byDay = Math.abs(minutes) === 1440
    // A day keeps the time, even one outside the hours drawn; a step in time stays inside them and on the day
    const clock = Math.max(
      dayStartHour * 60,
      Math.min(minutesOfDay(post.start) + minutes, dayEndHour * 60 - SNAP_MINUTES)
    )
    const next = byDay ? addDays(post.start, Math.sign(minutes)) : atMinutes(post.start, clock)
    if (!byDay && Math.sign(next.getTime() - post.start.getTime()) !== Math.sign(minutes)) return
    onMove(post, next)
    if (!days.some((day) => dayKey(day) === dayKey(next))) onReveal(next)
    focusLater(columnsRef, `[data-post-id="${CSS.escape(post.id)}"]`)
  }, [columnsRef, dayEndHour, dayStartHour, days, onMove, onOpen, onReveal, onUnschedule])
}
