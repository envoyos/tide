import { type KeyboardEvent, type RefObject, useCallback } from "react"

import { addDays } from "date-fns"

import { focusLater } from "./focus-later.ts"
import { atMinutes, minutesOfDay, SNAP_MINUTES } from "./layout.ts"
import { dayKey } from "./period.ts"
import type { BlockPost } from "./post-block.tsx"
import { toWallClock } from "./time-zone.ts"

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
  readonly timeZone: string | undefined
  /** The instant a post put at a time on the calendar's clock is for. */
  readonly instantAt: (post: BlockPost, at: Date) => number
  readonly onMove: (post: BlockPost, at: number) => void
  readonly onUnschedule: (id: string) => void
  /** Shows the day a post moved to, off screen until then. */
  readonly onReveal: (date: Date) => void
}

/** A focused post's keys: Enter opens it, Delete sends it back to the tray, Alt and an arrow moves it. */
export function useBlockKeys(input: BlockKeysInput) {
  const { columnsRef, dayEndHour, dayStartHour, days, instantAt, onMove, onOpen, onReveal, onUnschedule, timeZone } =
    input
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
    // A step that stays on the day and inside the hours is real time, so it passes a clock change either way.
    const stepped = post.at + minutes * 60_000
    const reads = toWallClock(new Date(stepped), timeZone)
    const inside = dayKey(reads) === dayKey(post.start) && minutesOfDay(reads) >= dayStartHour * 60 &&
      minutesOfDay(reads) <= dayEndHour * 60 - SNAP_MINUTES
    const at = byDay
      ? instantAt(post, addDays(post.start, Math.sign(minutes)))
      : inside
      ? stepped
      : instantAt(post, atMinutes(post.start, clock))
    if (Math.sign(at - post.at) !== Math.sign(minutes)) return
    onMove(post, at)
    const next = toWallClock(new Date(at), timeZone)
    if (!days.some((day) => dayKey(day) === dayKey(next))) onReveal(next)
    focusLater(columnsRef, `[data-post-id="${CSS.escape(post.id)}"]`)
  }, [columnsRef, dayEndHour, dayStartHour, days, instantAt, onMove, onOpen, onReveal, onUnschedule, timeZone])
}
