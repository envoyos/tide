import type { QuietHours } from "@envoyos/tide-domain/settings/Settings"

import type { HourCycle } from "../../format.ts"
import type { CalendarLink } from "./links.ts"

/** An X account the calendar draws: its posts are tinted with its colour. */
export interface CalendarAccount {
  readonly id: string
  readonly handle: string
  /** Any CSS colour; blocks are tinted with it and edged in it. */
  readonly color: string
  /** Its X profile image, when captured: shown on its blocks and drafts. */
  readonly avatarUrl?: string | null
}

/**
 * A post on the calendar: `scheduled` (a suggestion with a reminder, draggable), `posted` (on X already, fixed) or
 * `proposed` (a time tide suggests and nobody picked yet, drawn as a dashed ghost).
 */
export interface CalendarPost {
  readonly id: string
  readonly accountId: string
  /** Epoch milliseconds. */
  readonly at: number
  readonly state: "scheduled" | "posted" | "proposed"
  readonly text: string
  /** An original post (not a reply): only originals count toward the posting limits. */
  readonly original: boolean
  /** A posted post's result, short: "4.1k views". */
  readonly outcome?: string
}

/** An accepted suggestion with no time yet: it waits in the tray until it is dragged onto the grid. */
export interface CalendarDraft {
  readonly id: string
  readonly accountId: string
  readonly text: string
  readonly original: boolean
}

/** The views: a week, three days, a day, and the coming days as a list (the phone's fallback). */
export type CalendarView = "week" | "3day" | "day" | "agenda"

export interface PostCalendarProps {
  readonly posts: ReadonlyArray<CalendarPost>
  /** Accepted drafts with no time yet: the tray. */
  readonly drafts: ReadonlyArray<CalendarDraft>
  readonly accounts: ReadonlyArray<CalendarAccount>
  readonly quietHours?: QuietHours | null
  /** The user's time zone; the viewer's without one. */
  readonly timeZone?: string
  /** The clock times are named on; the nearest `FormatProvider`'s without one. */
  readonly hourCycle?: HourCycle
  readonly dayStartHour?: number
  readonly dayEndHour?: number
  readonly loading?: boolean
  /** Said over the grid when the period on screen holds no post (and nothing is loading). */
  readonly emptyLabel?: string
  /** Any day of the period on screen, on the calendar's clock; today without one. */
  readonly date?: Date
  readonly onDateChange?: (date: Date) => void
  readonly view?: CalendarView
  readonly onViewChange?: (view: CalendarView) => void
  /** Single-key shortcuts on the whole page; off when several calendars share one. */
  readonly shortcuts?: boolean
  /** The phone layout (a swipeable grid or a list; the tray as a bottom sheet). Follows the screen's width unless given. */
  readonly phone?: boolean
  /** Whether the drafts' panel starts open. */
  readonly defaultTrayOpen?: boolean
  /** Moves a scheduled post. Resolve once `posts` holds the new time; reject to roll the move back. */
  readonly onMove: (id: string, at: number) => Promise<void>
  /** Schedules a draft from the tray. Resolve once `posts` holds it. */
  readonly onSchedule: (draftId: string, at: number) => Promise<void>
  /** Sends a scheduled post back to the tray. Resolve once `drafts` holds it. */
  readonly onUnschedule: (id: string) => Promise<void>
  readonly onOpen?: (id: string) => void
  /** Posts planned together (by id): a line joins them on the week, and the list shows them one after the other. */
  readonly links?: ReadonlyArray<CalendarLink>
  /** How good a time is for an account to post, 0 to 1: the week's hours are tinted by the best of the accounts. */
  readonly shading?: (accountId: string, at: number) => number
  readonly className?: string
}
