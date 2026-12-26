import { useCallback, useMemo } from "react"

import { isQuiet, type QuietHours } from "@envoyos/tide-domain/settings/Settings"
import * as DateTime from "effect/DateTime"

import { atMinutes } from "./layout.ts"
import type { CalendarAccount, CalendarDraft } from "./model.ts"
import { fullDays, quietSpans, resistQuiet, type RulePost, spacingOf } from "./rules.ts"
import { fromWallClock } from "./time-zone.ts"

/** "Too close, quiet hours": why a spot is amber or resists, the first word capitalised. */
const noteOf = (reasons: ReadonlyArray<string | false>): string | undefined => {
  const words = reasons.filter((reason): reason is string => reason !== false).join(", ")
  return words === "" ? undefined : words[0]!.toUpperCase() + words.slice(1)
}

/** What the calendar's posting rules read. Times drawn are on `timeZone`'s clock; days and quiet hours are `zone`'s. */
export interface PostingRulesInput {
  /** Each post's own instant: a wall-clock time read back loses which of a repeated hour it was. */
  readonly posts: ReadonlyArray<RulePost>
  readonly accounts: ReadonlyArray<CalendarAccount>
  readonly quietHours: QuietHours | null | undefined
  readonly shading: ((accountId: string, at: number) => number) | undefined
  readonly timeZone: string | undefined
  readonly zone: string
  readonly dayStartHour: number
  readonly dayEndHour: number
}

/** The posting limits, quiet hours and good hours of the grid, and what they say about putting a post at a time. */
export function usePostingRules(input: PostingRulesInput) {
  const { accounts, dayEndHour, dayStartHour, posts, quietHours, shading, timeZone, zone } = input
  const shade = useMemo(
    () =>
      shading === undefined || accounts.length === 0 ? undefined : (day: Date, hour: number) => {
        const at = fromWallClock(atMinutes(day, hour * 60), timeZone).getTime()
        return Math.max(...accounts.map((account) => shading(account.id, at)))
      },
    [accounts, shading, timeZone]
  )
  const quiet = useMemo(() => quietSpans(quietHours, dayStartHour, dayEndHour), [quietHours, dayStartHour, dayEndHour])
  const resist = useMemo(() => {
    if (quiet.length === 0) return undefined
    const grid = { from: dayStartHour * 60, to: dayEndHour * 60 }
    // The pointer's minutes run past midnight-relative time only within one day: resist that day's clock
    return (minutes: number) => resistQuiet(minutes, quiet, grid)
  }, [quiet, dayStartHour, dayEndHour])
  // A post moved within an hour the clocks repeat stays on its side of the change.
  const instantAt = useCallback(
    (item: { readonly id: string }, at: Date) =>
      fromWallClock(at, timeZone, posts.find((post) => post.id === item.id)?.at).getTime(),
    [posts, timeZone]
  )
  const full = useMemo(() => fullDays(posts, zone), [posts, zone])

  /** What the rules say about putting `item` at `at`: the instant that is, its spacing, quiet hours, and why it is amber or resists. */
  const rulesAt = useCallback((item: Pick<CalendarDraft, "id" | "accountId" | "original">, at: Date) => {
    const epoch = instantAt(item, at)
    const spacing = spacingOf(posts, { ...item, at: epoch }, zone)
    const quiet = isQuiet({ timeZone: zone, quietHours: quietHours ?? null }, DateTime.makeUnsafe(epoch))
    const tooClose = spacing.tooClose.length > 0
    return {
      at: epoch,
      spacing,
      quiet,
      warn: tooClose || spacing.dayFull,
      note: noteOf([tooClose && "too close", spacing.dayFull && "day full", quiet && "quiet hours"])
    }
  }, [instantAt, quietHours, posts, zone])

  return { shade, quiet, resist, full, instantAt, rulesAt }
}

export type RulesAt = ReturnType<typeof usePostingRules>["rulesAt"]
