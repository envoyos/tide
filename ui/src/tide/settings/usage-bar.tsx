import { useMemo } from "react"

import { numbers } from "../../format.ts"
import { cn } from "../../lib/cn.ts"

/** One part of what is used: its name, how much, and its colour (a CSS colour or token). */
export interface UsagePart {
  readonly key: string
  readonly label: string
  readonly value: number
  readonly colour: string
}

/** Near the limit from 80%, at it from 100%: each says so in words as well as colour. */
type Level = "room" | "near" | "full" | "over"

const levelOf = (ratio: number): Level => ratio > 1 ? "over" : ratio >= 1 ? "full" : ratio >= 0.8 ? "near" : "room"

const LEVEL_WORDS: Record<Level, string> = {
  room: "",
  near: ", near the limit",
  full: ", limit reached",
  over: ", over the limit"
}

const LEVEL_TEXT: Record<Level, string> = {
  room: "text-fg-muted",
  near: "text-warning-fg",
  full: "text-danger-fg",
  over: "text-danger-fg"
}

/**
 * Each part's colour at a level: its own while there is room, else amber or red, each later part on the bar fainter
 * so the parts stay apart.
 */
const coloursAt = (level: Level, parts: ReadonlyArray<UsagePart>): ReadonlyArray<string> => {
  let shown = 0
  return parts.map((part) => {
    if (level === "room") return part.colour
    const strength = 100 - Math.min(shown, 2) * 30
    if (part.value > 0) shown++
    return `color-mix(in srgb, var(${
      level === "near" ? "--color-warning" : "--color-danger"
    }) ${strength}%, transparent)`
  })
}

function Segment(
  { colour, value, limit }: { readonly colour: string; readonly value: number; readonly limit: number }
) {
  const style = useMemo(
    () => ({ width: `${Math.min(100, (value / limit) * 100)}%`, background: colour }),
    [colour, limit, value]
  )
  return <span className="h-full transition-[width] duration-500 ease-snappy" style={style} />
}

function Dot({ colour }: { readonly colour: string }) {
  const style = useMemo(() => ({ background: colour }), [colour])
  return <i className="size-2 shrink-0 rounded-full" style={style} />
}

/**
 * How much of a limit is used, split into its parts: the total against the limit over a bar where each part takes
 * its share in its colour, then a legend with each part's amount. From 80% the bar turns amber and from 100% red, and
 * the share says "near the limit", "limit reached" or "over the limit". A single part needs no legend: its name leads
 * the amounts on one line. `format` writes the amounts (bytes by default).
 */
export function UsageBar({
  parts,
  limit,
  format = numbers.bytes,
  label = "Storage used",
  className
}: {
  readonly parts: ReadonlyArray<UsagePart>
  readonly limit: number
  readonly format?: (value: number) => string
  /** The meter's accessible name. */
  readonly label?: string
  readonly className?: string
}) {
  const used = parts.reduce((sum, part) => sum + part.value, 0)
  const ratio = limit === 0 ? 0 : used / limit
  const level = levelOf(ratio)
  const colours = coloursAt(level, parts)
  // Below the limit the share rounds down, so 99.6% never reads as a full 100%.
  const percent = ratio < 1 ? Math.floor(ratio * 100) : Math.round(ratio * 100)
  const only = parts.length === 1 ? parts[0] : undefined
  return (
    <div className={cn("flex flex-col", only === undefined ? "gap-3" : "gap-2", className)}>
      {only === undefined ?
        (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="text-[22px] leading-7 font-semibold tracking-[-0.03em] text-fg tabular">
              {format(used)}
              <span className="ms-1.5 text-[14px] font-normal tracking-normal text-fg-muted">of {format(limit)}</span>
            </span>
            <span
              className={cn(
                "text-[13px] leading-[18px] tabular",
                LEVEL_TEXT[level]
              )}
            >
              {percent}% used{LEVEL_WORDS[level]}
            </span>
          </div>
        ) :
        (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <span className="font-medium text-fg">{only.label}</span>
            <span className={cn("tabular", LEVEL_TEXT[level])}>
              {format(used)} of {format(limit)}
              {LEVEL_WORDS[level]}
            </span>
          </div>
        )}
      <div
        // The bar is drawn from spans (a <meter> can't hold parts), so it takes the meter role with the total as its value.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={`${format(used)} of ${format(limit)}`}
        aria-label={label}
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-field-2"
      >
        {parts.map((part, index) =>
          part.value > 0 ?
            <Segment key={part.key} colour={colours[index] ?? part.colour} value={part.value} limit={limit} /> :
            null
        )}
      </div>
      {only === undefined ?
        (
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] leading-[18px]">
            {parts.map((part, index) => (
              <li key={part.key} className="flex items-center gap-1.5">
                <Dot colour={colours[index] ?? part.colour} />
                <span className="text-fg">{part.label}</span>
                <span className="text-fg-muted tabular">{format(part.value)}</span>
              </li>
            ))}
          </ul>
        ) :
        null}
    </div>
  )
}
