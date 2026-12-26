import { useMemo } from "react"

import { useHotkey } from "@tanstack/react-hotkeys"

import type { CalendarView } from "./model.ts"

const ZOOM_STEP = 1.25

/**
 * The calendar's single-key shortcuts. Mounted only when they are on: a registration claims its keys page-wide even
 * while disabled, so every calendar with them off would claim them again.
 */
export function CalendarKeys({ paused, phone, agenda, onToday, onStep, onView, onHelp, onZoom, onTray }: {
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
