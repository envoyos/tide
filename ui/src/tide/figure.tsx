import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react"
import { odometer } from "torph/plugins/odometer"
import { TextMorph } from "torph/react"

import { numbers } from "../format.ts"
import { cn } from "../lib/cn.ts"

const ODOMETER = [odometer()]

/** A count the way X writes it: 940, 4.8K, 1.2M. */
export const compactCount = (value: number): string => numbers.compact(value)

/** A number whose digits roll by place value to each new value (torph's odometer), in tabular figures. */
export function Figure({
  value,
  compact = true,
  className
}: {
  readonly value: number
  /** 4.8K rather than 4,812. */
  readonly compact?: boolean
  readonly className?: string
}) {
  return (
    <TextMorph plugins={ODOMETER} className={cn("tabular whitespace-nowrap", className)}>
      {compact ? numbers.compact(value) : numbers.number(value)}
    </TextMorph>
  )
}

const DIRECTION = {
  up: { Icon: ArrowUpRightIcon, tone: "text-valid-fg" },
  down: { Icon: ArrowDownRightIcon, tone: "text-danger-fg" },
  flat: { Icon: MinusIcon, tone: "text-fg-muted" }
} as const

/** A change never told by colour alone: an arrow, a sign and the tone, its digits rolling. */
export function Change({ value, className }: { readonly value: number; readonly className?: string }) {
  const { Icon, tone } = DIRECTION[value > 0 ? "up" : value < 0 ? "down" : "flat"]
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium tabular whitespace-nowrap", tone, className)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2.25} />
      <TextMorph plugins={ODOMETER}>{numbers.compact(value, { signed: true })}</TextMorph>
    </span>
  )
}
