import { type PointerEvent, type RefObject, useCallback, useId, useMemo, useRef, useState } from "react"

import type { QuietHours } from "@envoyos/tide-domain/settings/Settings"
import { clockText } from "@envoyos/tide-domain/time/Clock"
import { addDays, format } from "date-fns"
import { useMediaQuery, useResizeObserver } from "usehooks-ts"

import { useFormat } from "../../format-provider.tsx"
import type { HourCycle } from "../../format.ts"
import { useHaptics } from "../../haptics.tsx"
import { cn } from "../../lib/cn.ts"
import { AgendaView } from "./agenda-view.tsx"
import { CalendarHeader } from "./calendar-header.tsx"
import { CalendarKeys } from "./calendar-keys.tsx"
import { DraftTray } from "./draft-tray.tsx"
import { focusLater } from "./focus-later.ts"
import { minutesOfDay, SNAP_MINUTES } from "./layout.ts"
import type { CalendarLink } from "./links.ts"
import type { CalendarAccount, CalendarDraft, CalendarPost, CalendarView } from "./model.ts"
import { dayKey, DAYS_OF, periodDays, periodStart, rangeLabel } from "./period.ts"
import type { BlockPost } from "./post-block.tsx"
import { ShortcutsDialog } from "./shortcuts-dialog.tsx"
import { SlotPicker } from "./slot-picker.tsx"
import { TimeGrid } from "./time-grid.tsx"
import { toWallClock, wallDay, wallTimeAt } from "./time-zone.ts"
import { useBlockKeys } from "./use-block-keys.ts"
import { useControllable } from "./use-controllable.ts"
import { useDragLook } from "./use-drag-look.ts"
import { useHourZoom } from "./use-hour-zoom.ts"
import { useNow } from "./use-now.ts"
import { usePendingChanges } from "./use-pending-changes.ts"
import { usePlacement } from "./use-placement.ts"
import { type DragItem, usePostDrag } from "./use-post-drag.ts"
import { usePostingRules } from "./use-posting-rules.ts"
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

const MIN_HOUR_HEIGHT = 64
const DESKTOP_VIEWS: ReadonlyArray<CalendarView> = ["week", "3day", "day", "agenda"]
const PHONE_VIEWS: ReadonlyArray<CalendarView> = ["3day", "day", "agenda"]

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
  const [shownDate, setDate] = useControllable(props.date, () => now, props.onDateChange)
  const date = useMemo(() => wallDay(shownDate), [shownDate])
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
  const days = useMemo(() => periodDays(wallTimeAt(first), view), [first, view])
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
    () => shown.posts.map((post) => ({ ...post, start: toWallClock(new Date(post.at), timeZone) })),
    [shown.posts, timeZone]
  )
  const { full, instantAt, quiet, resist, rulesAt, shade } = usePostingRules({
    posts: shown.posts,
    accounts,
    quietHours: props.quietHours,
    shading: props.shading,
    timeZone,
    zone,
    dayStartHour,
    dayEndHour
  })
  const when = useCallback((at: Date) => `${format(at, "EEEE")}, ${clockText(minutesOfDay(at), hourCycle)}`, [
    hourCycle
  ])
  const empty = props.emptyLabel !== undefined &&
    !blocks.some((block) => days.some((day) => dayKey(day) === dayKey(block.start)))

  const step = useCallback((direction: -1 | 1) => setDate(addDays(date, direction * DAYS_OF[view])), [
    setDate,
    date,
    view
  ])

  const commitMove = useCallback((post: { readonly id: string }, at: number) => {
    run({ kind: "move", id: post.id, at }, () => props.onMove(post.id, at))
    setAnnouncement(`Moved to ${when(toWallClock(new Date(at), timeZone))}`)
  }, [props, run, timeZone, when])

  const unschedule = useCallback((id: string) => {
    const post = props.posts.find((candidate) => candidate.id === id)
    if (!post) return
    run({ kind: "unschedule", post }, () => props.onUnschedule(id))
    setAnnouncement("Unscheduled")
  }, [props, run])

  const onDrop = useCallback((item: DragItem, target: { kind: "grid"; start: Date } | { kind: "tray" }) => {
    haptic("selection")
    if (target.kind === "tray") return unschedule(item.id)
    if (item.origin === "grid") return commitMove(item, instantAt(item, target.start))
    const draft = props.drafts.find((candidate) => candidate.id === item.id)
    if (!draft) return
    const at = instantAt(draft, target.start)
    run({ kind: "schedule", draft, at }, () => props.onSchedule(draft.id, at))
    setAnnouncement(`Scheduled for ${when(target.start)}`)
  }, [commitMove, haptic, instantAt, props, run, unschedule, when])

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

  const { dragLook, trayPlacement } = useDragLook({ drag, placing, x, y, now, hourCycle, rulesAt })

  const onBlockKeyDown = useBlockKeys({
    days,
    dayStartHour,
    dayEndHour,
    columnsRef,
    timeZone,
    instantAt,
    onOpen: open,
    onMove: commitMove,
    onUnschedule: unschedule,
    onReveal: setDate
  })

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
