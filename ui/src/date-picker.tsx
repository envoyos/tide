import { type ComponentProps, createContext, type ReactNode, use, useCallback, useState } from "react"

import {
  DatePicker as DatePickerRoot,
  DatePickerClear as DatePickerClearPrimitive,
  DatePickerContent as DatePickerContentPrimitive,
  DatePickerInput as DatePickerInputPrimitive,
  DatePickerPreset as DatePickerPresetPrimitive,
  DatePickerTrigger as DatePickerTriggerPrimitive
} from "@ui-sdk/react/date-picker"
import { CalendarIcon, XIcon } from "lucide-react"

import { CalendarBody } from "./calendar.tsx"
import { useHaptics } from "./haptics.tsx"
import { cn } from "./lib/cn.ts"
import { floatingSurface } from "./lib/overlay-styles.ts"
import { fieldFocusWithin, fieldHover } from "./lib/select-styles.ts"

type RootProps = ComponentProps<typeof DatePickerRoot>
type Classed<T> = Omit<T, "className"> & { readonly className?: string }

/** The calendar anchors to the whole field shell rather than the focused input. */
const FieldContext = createContext<HTMLDivElement | null>(null)

export type DatePickerProps = Classed<Omit<RootProps, "children">> & {
  readonly children?: ReactNode
  /** `sm` lines up with a small `Input` or `Select`. */
  readonly size?: "sm" | "md"
}

/** The field shell: inputs, then the clear and calendar buttons. */
export function DatePicker({ className, size = "md", onValueChange, children, ...props }: DatePickerProps) {
  const haptic = useHaptics()
  const [field, setField] = useState<HTMLDivElement | null>(null)
  const change = useCallback<NonNullable<RootProps["onValueChange"]>>(
    (value, details) => {
      haptic("selection")
      onValueChange?.(value, details)
    },
    [haptic, onValueChange]
  )
  return (
    <DatePickerRoot
      {...props}
      ref={setField}
      onValueChange={change}
      className={cn(
        "group/picker flex w-full max-w-80 min-w-0 items-center bg-field text-fg shadow-[inset_0_0_0_1px_var(--color-border)] transition-[background-color,box-shadow] duration-150",
        size === "sm"
          ? "h-9 rounded-[10px] ps-3 pe-1 [&_button]:size-7 [&_button]:rounded-lg [&_input]:text-sm"
          : "h-12 gap-1 rounded-md ps-4 pe-1.5",
        fieldHover,
        fieldFocusWithin,
        "data-invalid:bg-danger-tint/70 data-invalid:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-danger)_32%,transparent)]",
        "data-invalid:focus-within:shadow-[0_0_0_2px_var(--color-bg),0_0_0_4px_var(--color-danger)]",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
    >
      <FieldContext value={field}>{children}</FieldContext>
    </DatePickerRoot>
  )
}

export function DatePickerInput({
  className,
  ...props
}: Classed<ComponentProps<typeof DatePickerInputPrimitive>>) {
  return (
    <DatePickerInputPrimitive
      {...props}
      className={cn(
        "h-full min-w-0 flex-1 bg-transparent text-base tabular outline-none placeholder:text-fg-subtle",
        className
      )}
    />
  )
}

export function DatePickerSeparator() {
  return (
    <span aria-hidden="true" className="px-1 text-fg-subtle">
      –
    </span>
  )
}

const iconButton =
  "grid size-9 shrink-0 place-items-center rounded-[10px] text-icon-strong outline-none transition-[background-color,color,scale,opacity] duration-150 hover:bg-hover hover:text-ink active:scale-90 focus-ring"

export function DatePickerTrigger({
  className,
  ...props
}: Classed<Omit<ComponentProps<typeof DatePickerTriggerPrimitive>, "children">>) {
  return (
    <DatePickerTriggerPrimitive
      aria-label="Choose date"
      {...props}
      className={cn(
        iconButton,
        "group-data-open/picker:bg-pressed group-data-open/picker:text-accent",
        className
      )}
    >
      <CalendarIcon aria-hidden="true" className="size-[18px]" />
    </DatePickerTriggerPrimitive>
  )
}

export function DatePickerClear({
  className,
  ...props
}: Classed<Omit<ComponentProps<typeof DatePickerClearPrimitive>, "children">>) {
  return (
    <DatePickerClearPrimitive
      aria-label="Clear date"
      {...props}
      className={cn(
        iconButton,
        "data-empty:pointer-events-none data-empty:scale-75 data-empty:opacity-0",
        className
      )}
    >
      <XIcon aria-hidden="true" className="size-4" />
    </DatePickerClearPrimitive>
  )
}

export type DatePickerContentProps =
  & Classed<
    Omit<ComponentProps<typeof DatePickerContentPrimitive>, "children">
  >
  & {
    /** Presets shown in a column beside the calendar. */
    readonly presets?: ReactNode
  }

export function DatePickerContent({
  className,
  presets,
  sideOffset = 8,
  align = "start",
  ...props
}: DatePickerContentProps) {
  const field = use(FieldContext)
  return (
    <DatePickerContentPrimitive
      {...(field ? { anchor: field } : {})}
      {...props}
      sideOffset={sideOffset}
      align={align}
      className={cn(
        floatingSurface,
        "shadow-(--shadow-popover) flex max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-xl p-3 sm:flex-row",
        className
      )}
    >
      {presets ?
        (
          <div className="-mx-1 flex gap-0.5 overflow-x-auto border-b border-hairline px-1 pb-2 sm:mx-0 sm:w-36 sm:flex-col sm:overflow-visible sm:border-e sm:border-b-0 sm:px-0 sm:pe-2 sm:pb-0">
            {presets}
          </div>
        ) :
        null}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-y-3">
        <CalendarBody />
      </div>
    </DatePickerContentPrimitive>
  )
}

export function DatePickerPreset({
  className,
  ...props
}: Classed<ComponentProps<typeof DatePickerPresetPrimitive>>) {
  return (
    <DatePickerPresetPrimitive
      {...props}
      className={cn(
        "flex h-9 shrink-0 items-center rounded-sm px-2.5 text-start text-sm font-medium whitespace-nowrap text-fg-muted outline-none transition-colors hover:bg-hover hover:text-ink focus-ring data-selected:bg-pressed data-selected:text-ink",
        className
      )}
    />
  )
}
