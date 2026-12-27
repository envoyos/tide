import { useMemo } from "react"

import { POSTING_LIMITS } from "@envoyos/tide-domain/plan/Timing"
import { clockText } from "@envoyos/tide-domain/time/Clock"
import { format } from "date-fns"

import type { HourCycle } from "../../format.ts"
import type { DayCount } from "./calendar-day-headers.tsx"
import type { TrayPlacement } from "./draft-tray.tsx"
import { minutesOfDay } from "./layout.ts"
import { dayKey } from "./period.ts"
import type { Placing } from "./use-placement.ts"
import type { RulesAt } from "./use-posting-rules.ts"
import type { DragLook } from "./week-view-grid.tsx"

export interface DragLookInput {
  readonly drag: DragLook["drag"] | null
  readonly placing: Placing | null
  readonly x: DragLook["x"]
  readonly y: DragLook["y"]
  readonly now: Date
  readonly hourCycle: HourCycle
  readonly rulesAt: RulesAt
}

/** How the post on the move looks, dragged or placed with the keys, and what the tray says while one is placed. */
export function useDragLook({ drag, hourCycle, now, placing, rulesAt, x, y }: DragLookInput) {
  const dragLook = useMemo((): (DragLook & { readonly count: DayCount | null }) | null => {
    const shown = placing ?
      {
        drag: {
          item: { ...placing.draft, origin: "tray" as const, start: null },
          target: { kind: "grid" as const, start: placing.start },
          dragging: true,
          returning: false
        },
        placing: true
      } :
      drag ?
      { drag, placing: false } :
      null
    if (!shown) return null
    const { target, item } = shown.drag
    const at = target.kind === "grid" ? target.start : item.start ?? now
    const onGrid = target.kind === "grid"
    const rules = rulesAt(item, at)
    return {
      drag: shown.drag,
      placing: shown.placing,
      x,
      y,
      post: { ...item, at: rules.at, start: at, state: "scheduled" },
      warn: onGrid && rules.warn,
      quiet: onGrid && rules.quiet,
      note: onGrid ? rules.note : undefined,
      tooClose: new Set(onGrid ? rules.spacing.tooClose : []),
      count: onGrid && item.original ?
        { day: dayKey(at), originals: rules.spacing.originals, limit: POSTING_LIMITS.originalsPerDay } :
        null
    }
  }, [drag, now, placing, rulesAt, x, y])

  const trayPlacement = useMemo((): TrayPlacement | null => {
    if (!placing || !dragLook) return null
    return {
      draftId: placing.draft.id,
      when: `${format(placing.start, "EEE, MMM d")}, ${clockText(minutesOfDay(placing.start), hourCycle)}`,
      note: dragLook.note,
      warn: dragLook.warn
    }
  }, [dragLook, hourCycle, placing])

  return { dragLook, trayPlacement }
}
