import { type ComponentProps, type HTMLAttributes, useCallback, useId } from "react"

import {
  NumberInput as NumberInputRoot,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  NumberInputScrubArea
} from "@ui-sdk/react/number-input"
import { MinusIcon, PlusIcon } from "./icons.tsx"

import { useHaptics } from "./haptics.tsx"
import { fieldSurface } from "./input.tsx"
import { cn } from "./lib/cn.ts"

// Radius is the well's 12px minus the 6px inset. White keys on the grey well in light; in dark they go flat one step above the well (Aave).
const STEP = [
  "grid shrink-0 place-items-center rounded-xs bg-bg text-fg shadow-hairline",
  "transition-[background-color,scale,opacity] duration-150 hover:bg-bg-2 active:scale-90 focus-ring",
  "dark:bg-field-2 dark:shadow-none dark:hover:bg-[color-mix(in_srgb,var(--color-field-2),var(--color-ink)_8%)]",
  "data-disabled:pointer-events-none data-disabled:opacity-35",
  // A disabled field already dims as a whole; its steppers must not fade a second time.
  "group-has-[input:disabled]/number:opacity-100!"
].join(" ")

export type NumberInputProps =
  & Omit<
    ComponentProps<typeof NumberInputRoot>,
    "className" | "children"
  >
  & {
    readonly className?: string
    readonly id?: string
    readonly placeholder?: string
    /** Text after the number, like a currency. Dragging it scrubs the value. */
    readonly unit?: string
    /** `sm` sits in a settings row, level with small selects and buttons. */
    readonly size?: "sm" | "md"
    readonly "aria-label"?: string
    readonly "aria-describedby"?: string
    readonly "aria-invalid"?: boolean | "true" | "false"
    readonly autoComplete?: string
    readonly inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"]
  }

/**
 * Steppers repeat while held, the wheel steps while focused, and the unit scrubs on drag. The unit also describes
 * the input, so "4" reads as "4, seats". Name, description and input props land on the input, not the wrapper.
 */
export function NumberInput({
  className,
  id,
  placeholder,
  unit,
  size = "md",
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  autoComplete,
  inputMode,
  ...props
}: NumberInputProps) {
  const trigger = useHaptics()
  const tick = useCallback(() => trigger("selection"), [trigger])
  const unitId = useId()
  const step = cn(STEP, size === "sm" ? "size-7" : "size-9")
  const description = [describedBy, unit ? unitId : undefined].filter(Boolean).join(" ")
  return (
    <NumberInputRoot {...props} className={cn("w-full", className)}>
      <NumberInputGroup
        className={cn(
          fieldSurface({ size }),
          size === "sm" ? "gap-1 px-1" : "gap-2 px-1.5",
          "group/number flex items-center data-scrubbing:bg-bg dark:data-scrubbing:bg-field"
        )}
      >
        <NumberInputDecrement aria-label="Decrease" className={step} onClick={tick}>
          <MinusIcon aria-hidden="true" className="size-4" />
        </NumberInputDecrement>
        <NumberInputControl
          {...(id === undefined ? {} : { id })}
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
          {...(description === "" ? {} : { "aria-describedby": description })}
          {...(invalid === undefined ? {} : { "aria-invalid": invalid })}
          {...(autoComplete === undefined ? {} : { autoComplete })}
          {...(inputMode === undefined ? {} : { inputMode })}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-center text-ellipsis font-semibold tabular-nums tracking-[-0.02em] outline-none placeholder:font-normal placeholder:text-fg-subtle",
            size === "sm" ? "text-sm" : "text-[17px]"
          )}
        />
        {unit ?
          (
            <NumberInputScrubArea
              id={unitId}
              className="cursor-ew-resize rounded-sm px-1 text-[15px] font-medium text-fg-subtle select-none hover:text-fg-muted"
            >
              {unit}
            </NumberInputScrubArea>
          ) :
          null}
        <NumberInputIncrement aria-label="Increase" className={step} onClick={tick}>
          <PlusIcon aria-hidden="true" className="size-4" />
        </NumberInputIncrement>
      </NumberInputGroup>
    </NumberInputRoot>
  )
}
