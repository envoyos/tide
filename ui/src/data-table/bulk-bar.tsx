import type { ReactNode, Ref } from "react"

import { motion } from "motion/react"
import { TextMorph } from "torph/react"
import { XIcon } from "../icons.tsx"

import { cn } from "../lib/cn.ts"
import { cssBezier, ease } from "../lib/motion.ts"

const BAR = {
  initial: { y: 24, opacity: 0, scale: 0.96 },
  animate: { y: 0, opacity: 1, scale: 1 },
  exit: { y: 24, opacity: 0, scale: 0.96 },
  transition: { type: "spring", stiffness: 520, damping: 38 }
} as const

const SNAPPY = cssBezier(ease.snappy)

/** Floats over the table while rows are selected: how many, the caller's actions, and a way to clear them. */
export function BulkBar({ ref, count, children, onClear }: {
  readonly ref: Ref<HTMLDivElement>
  readonly count: number
  readonly children: ReactNode
  readonly onClear: () => void
}) {
  return (
    <motion.div
      ref={ref}
      {...BAR}
      className="absolute inset-x-0 bottom-4 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-1 rounded-full bg-overlay p-1.5 pl-4 text-white shadow-menu"
    >
      <span className="pr-2 text-sm font-medium tabular whitespace-nowrap">
        <TextMorph ease={SNAPPY}>{`${count} selected`}</TextMorph>
      </span>
      {children}
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="grid size-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-ring max-sm:size-9"
      >
        <XIcon aria-hidden="true" className="size-4" />
      </button>
    </motion.div>
  )
}

/** A dark-bar action button for `bulkActions`. */
export function DataTableAction({
  children,
  onClick,
  tone = "default"
}: {
  readonly children: ReactNode
  readonly onClick?: () => void
  readonly tone?: "default" | "danger"
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-[background-color,scale] duration-150 hover:bg-white/10 active:scale-95 focus-ring [&_svg]:size-4",
        // Phones fit only the icons in the bar. Zero-size text stays in the accessible name, which
        // `sr-only` can't do for a bare text child.
        "max-sm:size-9 max-sm:justify-center max-sm:gap-0 max-sm:px-0 max-sm:text-[0px]",
        tone === "danger" ? "text-[#ff9d98]" : "text-white"
      )}
    >
      {children}
    </button>
  )
}
