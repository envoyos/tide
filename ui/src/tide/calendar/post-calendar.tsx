import { POSTING_LIMITS } from "@envoyos/tide-domain/plan/Timing"
import { isQuiet, type QuietHours } from "@envoyos/tide-domain/settings/Settings"
import { clockText } from "@envoyos/tide-domain/time/Clock"
import { useHotkey } from "@tanstack/react-hotkeys"
import { addDays, format } from "date-fns"
import * as DateTime from "effect/DateTime"
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState
} from "react"
import { useMediaQuery, useResizeObserver } from "usehooks-ts"

import { useFormat } from "../../format-provider.tsx"
import type { HourCycle } from "../../format.ts"
import { useHaptics } from "../../haptics.tsx"
import { cn } from "../../lib/cn.ts"
import { AgendaView } from "./agenda-view.tsx"
import type { DayCount } from "./calendar-day-headers.tsx"
import { CalendarHeader } from "./calendar-header.tsx"
import { DraftTray, type TrayPlacement } from "./draft-tray.tsx"
import { atMinutes, minutesOfDay } from "./layout.ts"
import type { CalendarLink } from "./links.ts"
import type { CalendarAccount, CalendarDraft, CalendarPost, CalendarView } from "./model.ts"
import { DAYS_OF, periodDays, periodStart, rangeLabel } from "./period.ts"
import type { BlockPost } from "./post-block.tsx"
import { fullDays, quietSpans, resistQuiet, type RulePost, spacingOf } from "./rules.ts"
import { ShortcutsDialog } from "./shortcuts-dialog.tsx"
import { SlotPicker } from "./slot-picker.tsx"
import { TimeGrid } from "./time-grid.tsx"
import { fromWallClock, toWallClock } from "./time-zone.ts"
import { useHourZoom } from "./use-hour-zoom.ts"
import { useNow } from "./use-now.ts"
import { usePendingChanges } from "./use-pending-changes.ts"
import { usePlacement } from "./use-placement.ts"
import { type DragItem, usePostDrag } from "./use-post-drag.ts"
import type { DragLook } from "./week-view-grid.tsx"
import { TIME_AXIS_WIDTH } from "./week-view-time-axis.tsx"

export type { CalendarLink } from "./links.ts"
export type { CalendarAccount, CalendarDraft, CalendarPost, CalendarView } from "./model.ts"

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

const SNAP_MINUTES = 15
const MIN_HOUR_HEIGHT = 64
const DESKTOP_VIEWS: ReadonlyArray<CalendarView> = ["week", "3day", "day", "agenda"]
const PHONE_VIEWS: ReadonlyArray<CalendarView> = ["3day", "day", "agenda"]
const ALT_MOVES: Readonly<Record<string, number>> = {
  ArrowUp: -SNAP_MINUTES,
  ArrowDown: SNAP_MINUTES,
  ArrowLeft: -1440,
  ArrowRight: 1440
}

const ZOOM_STEP = 1.25

const dayKey = (date: Date) => format(date, "yyyy-MM-dd")

/** "Too close, quiet hours": why a spot is amber or resists, the first word capitalised. */
const noteOf = (reasons: ReadonlyArray<string | false>): string | undefined => {
  const words = reasons.filter((reason): reason is string => reason !== false).join(", ")
  return words === "" ? undefined : words[0]!.toUpperCase() + words.slice(1)
}

/** Focuses what `selector` finds in `ref` once the next frame has drawn it. */
const focusLater = (ref: RefObject<HTMLElement | null>, selector: string) =>
  requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(selector)?.focus())

function useControllable<A>(value: A | undefined, initial: () => A, onChange: ((value: A) => void) | undefined) {
  const [own, setOwn] = useState(initial)
  const set = useCallback((next: A) => {
    setOwn(next)
    onChange?.(next)
  }, [onChange])
  return [value ?? own, set] as const
}

/**
 * The calendar's single-key shortcuts. Mounted only when they are on: a registration claims its keys page-wide even
 * while disabled, so every calendar with them off would claim them again.
 */
function CalendarKeys({ paused, phone, agenda, onToday, onStep, onView, onHelp, onZoom, onTray }: {
  readonly paused: boolean
  readonly phone: boolean
  readonly agenda: boolean
  readonly onToday: () => void
  readonly onStep: (direction: -1 | 1) => void
  readonly onView: (view: CalendarView) => void
  readonly onHelp: () => void
  readonly onZoom: (factor: number) => void
  readonly onTray: () => void
}) {
  const keys = useMemo(() => ({ enabled: !paused }), [paused])
  const tray = useMemo(() => ({ enabled: !paused && !agenda }), [paused, agenda])
  useHotkey("T", onToday, keys)
  useHotkey("J", () => onStep(1), keys)
  useHotkey("K", () => onStep(-1), keys)
  useHotkey("ArrowRight", () => onStep(1), keys)
  useHotkey("ArrowLeft", () => onStep(-1), keys)
  useHotkey("1", () => onView("day"), keys)
  useHotkey("3", () => onView("3day"), keys)
  useHotkey("7", () => {
    if (!phone) onView("week")
  }, keys)
  useHotkey("?", onHelp, keys)
  useHotkey("=", () => onZoom(ZOOM_STEP), keys)
  useHotkey("-", () => onZoom(1 / ZOOM_STEP), keys)
  useHotkey("D", onTray, tray)
  return null
}

/**
 * tide's calendar, after calendarcn: scheduled posts drag to a new time (snapping to 15 minutes, with the posting
 * limits read live, the quiet hours resisting), drafts drag in from the tray and back out, or are placed with the
 * arrow keys or a tap, and every change shows at once and rolls back if refused. A pinch or a ⌘ or Ctrl wheel zooms
 * the hours. A week, 3 days, a day or a list; no week on a phone, where the grid swipes. It has no frame of its own:
 * it fills what it is put in, its toolbar on top, the drafts in a panel that slides over the grid.
 */
export function PostCalendar(props: PostCalendarProps) {
  const { accounts, dayEndHour = 24, dayStartHour = 6, timeZone } = props
  const owners = useFormat().settings.hourCycle
  const hourCycle = props.hourCycle ?? owners
  // The domain reads days and quiet hours in a named zone: the viewer's, without one
  const zone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const narrow = useMediaQuery("(max-width: 639px)")
  const phone = props.phone ?? narrow
  const now = useNow(timeZone)
  const haptic = useHaptics()
  const [date, setDate] = useControllable(props.date, () => now, props.onDateChange)
  const [chosenView, setView] = useControllable(props.view, () => "3day" as CalendarView, props.onViewChange)
  const view: CalendarView = phone && chosenView === "week" ? "3day" : chosenView
  const [slot, setSlot] = useState<Date | null>(null)
  const [trayOpen, setTrayOpen] = useState(props.defaultTrayOpen ?? false)
  const trayId = useId()
  const [pickingDate, setPickingDate] = useState(false)
  const [help, setHelp] = useState<"guide" | "keys" | null>(null)
  const [announcement, setAnnouncement] = useState("")

  const scrollRef = useRef<HTMLDivElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const size = useResizeObserver({ ref: scrollRef as RefObject<HTMLDivElement> })

  const first = periodStart(date, view).getTime()
  const days = useMemo(() => periodDays(new Date(first), view), [first, view])
  const start = days[0]!
  const today = dayKey(now)
  const gridDays = useMemo(() => days.map((day) => ({ date: day, isToday: dayKey(day) === today })), [days, today])
  const hours = dayEndHour - dayStartHour
  const fit = Math.max(MIN_HOUR_HEIGHT, Math.floor((size.height ?? 0) / hours))
  const { hourHeight, pinching, zoomBy } = useHourZoom(scrollRef, fit, view !== "agenda")
  const columnWidth = ((size.width ?? TIME_AXIS_WIDTH) - TIME_AXIS_WIDTH) / days.length

  const { refused, run, settled, shown } = usePendingChanges(props.posts, props.drafts)
  const accountsById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts])
  const blocks = useMemo<ReadonlyArray<BlockPost>>(
    () => shown.posts.map(({ at, ...post }) => ({ ...post, start: toWallClock(new Date(at), timeZone) })),
    [shown.posts, timeZone]
  )
  // The rules read each post's own instant: a wall-clock time read back loses which of a repeated hour it was
  const rulePosts: ReadonlyArray<RulePost> = shown.posts
  const { quietHours, shading } = props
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
  const full = useMemo(() => fullDays(rulePosts, zone), [rulePosts, zone])
  const when = useCallback((at: Date) => `${format(at, "EEEE")}, ${clockText(minutesOfDay(at), hourCycle)}`, [
    hourCycle
  ])
  const empty = props.emptyLabel !== undefined &&
    !blocks.some((block) => days.some((day) => dayKey(day) === dayKey(block.start)))

  /** What the rules say about putting `item` at `at`: its spacing, quiet hours, and why it is amber or resists. */
  const rulesAt = useCallback((item: Pick<CalendarDraft, "id" | "accountId" | "original">, at: Date) => {
    const epoch = fromWallClock(at, timeZone).getTime()
    const spacing = spacingOf(rulePosts, { ...item, at: epoch }, zone)
    const quiet = isQuiet({ timeZone: zone, quietHours: quietHours ?? null }, DateTime.makeUnsafe(epoch))
    const tooClose = spacing.tooClose.length > 0
    return {
      spacing,
      quiet,
      warn: tooClose || spacing.dayFull,
      note: noteOf([tooClose && "too close", spacing.dayFull && "day full", quiet && "quiet hours"])
    }
  }, [quietHours, rulePosts, timeZone, zone])

  const step = useCallback((direction: -1 | 1) => setDate(addDays(date, direction * DAYS_OF[view])), [
    setDate,
    date,
    view
  ])

  const commitMove = useCallback((post: { readonly id: string }, at: Date) => {
    const epoch = fromWallClock(at, timeZone).getTime()
    run({ kind: "move", id: post.id, at: epoch }, () => props.onMove(post.id, epoch))
    setAnnouncement(`Moved to ${when(at)}`)
  }, [props, run, timeZone, when])

  const onDrop = useCallback((item: DragItem, target: { kind: "grid"; start: Date } | { kind: "tray" }) => {
    haptic("selection")
    if (target.kind === "tray") {
      const post = props.posts.find((candidate) => candidate.id === item.id)
      if (!post) return
      run({ kind: "unschedule", post }, () => props.onUnschedule(item.id))
      setAnnouncement("Unscheduled")
      return
    }
    if (item.origin === "grid") return commitMove(item, target.start)
    const draft = props.drafts.find((candidate) => candidate.id === item.id)
    if (!draft) return
    const at = fromWallClock(target.start, timeZone).getTime()
    run({ kind: "schedule", draft, at }, () => props.onSchedule(draft.id, at))
    setAnnouncement(`Scheduled for ${when(target.start)}`)
  }, [commitMove, haptic, props, run, timeZone, when])

  const { onOpen } = props
  const open = useCallback((id: string) => onOpen?.(id), [onOpen])
  const shift = useCallback((offset: number) => setDate(addDays(start, offset)), [setDate, start])
  const goToday = useCallback(() => setDate(now), [setDate, now])

  const grid = useMemo(() => ({ dayStartHour, dayEndHour, snapMinutes: SNAP_MINUTES }), [dayStartHour, dayEndHour])
  const noteAt = useCallback((draft: CalendarDraft, at: Date) => rulesAt(draft, at).note, [rulesAt])
  const onPlacingStart = useCallback(() => {
    setTrayOpen(false)
    haptic("selection")
  }, [haptic])
  const onPlacingCommit = useCallback((draft: CalendarDraft, at: Date) => {
    onDrop({ ...draft, origin: "tray", start: null }, { kind: "grid", start: at })
    focusLater(columnsRef, `[data-post-id="${CSS.escape(draft.id)}"]`)
  }, [onDrop])
  // Back where it was picked from: the tray opens again on the draft
  const onPlacingCancel = useCallback((draft: CalendarDraft) => {
    setTrayOpen(true)
    focusLater(trayRef, `[data-draft-id="${CSS.escape(draft.id)}"]`)
  }, [])
  const placement = usePlacement({
    drafts: shown.drafts,
    days,
    now,
    grid,
    noteAt,
    when,
    announce: setAnnouncement,
    onStart: onPlacingStart,
    onReveal: setDate,
    onCommit: onPlacingCommit,
    onCancel: onPlacingCancel
  })
  const { placing } = placement

  const { drag, startDrag, x, y } = usePostDrag({
    columnsRef,
    scrollRef,
    trayRef,
    days,
    hourHeight,
    snapMinutes: SNAP_MINUTES,
    dayStartHour,
    dayEndHour,
    edgeDays: DAYS_OF[view],
    onDrop,
    onOpen: (item) => open(item.id),
    onNavigate: shift,
    onPickUp: () => haptic("light"),
    ...(resist ? { resist } : {})
  })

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
      post: { ...item, start: at, state: "scheduled" },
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
      when: `${format(placing.start, "EEE d MMM")}, ${clockText(minutesOfDay(placing.start), hourCycle)}`,
      note: dragLook.note,
      warn: dragLook.warn
    }
  }, [dragLook, hourCycle, placing])

  const onBlockKeyDown = useCallback((event: KeyboardEvent<HTMLElement>, post: BlockPost) => {
    if (event.key === "Enter") return open(post.id)
    if (post.state !== "scheduled") return
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      const original = props.posts.find((candidate) => candidate.id === post.id)
      if (original) run({ kind: "unschedule", post: original }, () => props.onUnschedule(post.id))
      setAnnouncement("Unscheduled")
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
    commitMove(post, next)
    if (!days.some((day) => dayKey(day) === dayKey(next))) setDate(next)
    focusLater(columnsRef, `[data-post-id="${CSS.escape(post.id)}"]`)
  }, [commitMove, dayEndHour, dayStartHour, days, open, props, run, setDate])

  const onBlockPointerDown = useCallback((event: PointerEvent<HTMLElement>, post: BlockPost) => {
    if (post.state === "scheduled") startDrag(event, { ...post, origin: "grid" })
  }, [startDrag])
  const onBlockClick = useCallback((_: unknown, post: BlockPost) => {
    if (post.state !== "scheduled") open(post.id)
  }, [open])
  const onDraftPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>, draft: CalendarDraft) => {
      if (placing) return
      startDrag(event, { ...draft, origin: "tray", start: null })
    },
    [placing, startDrag]
  )
  const onPick = useCallback(
    (draft: CalendarDraft, at: Date) => onDrop({ ...draft, origin: "tray", start: null }, { kind: "grid", start: at }),
    [onDrop]
  )
  const closePicker = useCallback(() => setSlot(null), [])

  const showHelp = useCallback(() => setHelp("guide"), [])
  const closeHelp = useCallback((open: boolean) => {
    if (!open) setHelp(null)
  }, [])
  const shortcuts = props.shortcuts ?? true
  const paused = help !== null || pickingDate || slot !== null || placing !== null
  const toggleTrayKey = useCallback(() => setTrayOpen(!trayOpen), [trayOpen])
  const showKeys = useCallback(() => setHelp("keys"), [])

  const scheduling = drag?.dragging === true
  const fromGrid = scheduling && drag.item.origin === "grid"
  const toggleTray = useCallback(() => setTrayOpen((was) => !was), [])
  // Shut from inside (Escape, its close button), focus goes back to the toggle
  const onTrayOpenChange = useCallback((next: boolean) => {
    setTrayOpen(next)
    if (!next) document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(trayId)}"]`)?.focus()
  }, [trayId])
  const tray = useMemo(() => ({ count: shown.drafts.length, open: trayOpen, controls: trayId, onToggle: toggleTray }), [
    shown.drafts.length,
    toggleTray,
    trayId,
    trayOpen
  ])

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden bg-bg",
        scheduling && "cursor-grabbing [&_*]:cursor-grabbing",
        props.className
      )}
    >
      <CalendarHeader
        title={rangeLabel(days)}
        date={dayKey(date)}
        timeZone={timeZone}
        pickingDate={pickingDate}
        onPickingDate={setPickingDate}
        onDate={setDate}
        onHelp={showHelp}
        view={view}
        views={phone ? PHONE_VIEWS : DESKTOP_VIEWS}
        compact={phone}
        tray={view === "agenda" ? null : tray}
        onView={setView}
        onToday={goToday}
        onStep={step}
      />
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {view === "agenda" ?
          (
            <AgendaView
              from={start}
              today={now}
              posts={blocks}
              accounts={accountsById}
              hourCycle={hourCycle}
              loading={props.loading ?? false}
              links={props.links}
              onOpen={open}
            />
          ) :
          (
            <TimeGrid
              scrollRef={scrollRef}
              columnsRef={columnsRef}
              now={now}
              days={gridDays}
              hourHeight={hourHeight}
              dayStartHour={dayStartHour}
              dayEndHour={dayEndHour}
              snapMinutes={SNAP_MINUTES}
              hourCycle={hourCycle}
              blocks={blocks}
              accounts={accountsById}
              quiet={quiet}
              fullDays={full}
              count={dragLook?.drag.dragging ? dragLook.count : null}
              columnWidth={columnWidth}
              dragLook={dragLook}
              settled={settled}
              refused={refused}
              loading={props.loading ?? false}
              emptyLabel={empty ? props.emptyLabel : undefined}
              pinching={pinching}
              onSwipe={phone ? shift : undefined}
              onBlockPointerDown={onBlockPointerDown}
              onBlockClick={onBlockClick}
              onBlockKeyDown={onBlockKeyDown}
              onSlotDoubleClick={setSlot}
              onSlotClick={placing ? placement.move : undefined}
              shade={shade}
              links={props.links}
            />
          )}
        {view === "agenda" ? null : (
          <DraftTray
            id={trayId}
            drafts={shown.drafts}
            accounts={accountsById}
            layout={phone ? "sheet" : "panel"}
            open={trayOpen}
            onOpenChange={onTrayOpenChange}
            dropping={fromGrid}
            hovered={fromGrid && drag.target.kind === "tray"}
            lifted={scheduling && drag.item.origin === "tray"}
            draggedId={scheduling ? drag.item.id : placing?.draft.id ?? null}
            trayRef={trayRef}
            placement={trayPlacement}
            onPlace={placement.commit}
            onCancelPlace={placement.cancel}
            onDraftPointerDown={onDraftPointerDown}
            onDraftPick={placement.start}
          />
        )}
      </div>
      <SlotPicker
        slot={slot}
        drafts={shown.drafts}
        accounts={accountsById}
        hourCycle={hourCycle}
        onPick={onPick}
        onClose={closePicker}
      />
      {shortcuts ?
        (
          <CalendarKeys
            paused={paused}
            phone={phone}
            agenda={view === "agenda"}
            onToday={goToday}
            onStep={step}
            onView={setView}
            onHelp={showKeys}
            onZoom={zoomBy}
            onTray={toggleTrayKey}
          />
        ) :
        null}
      <ShortcutsDialog open={help !== null} expanded={help === "keys"} phone={phone} onOpenChange={closeHelp} />
      <p aria-live="polite" className="sr-only">{announcement}</p>
    </div>
  )
}
