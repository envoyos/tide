import { useCallback } from "react"

import { cn } from "./lib/cn.ts"
import { Select, SelectContent, SelectItem, SelectTrigger, type SelectTriggerProps } from "./select.tsx"

export interface ChoiceSelectProps<A extends string> {
  /** Names the select for screen readers. */
  readonly label: string
  /** What is chosen; `placeholder` shows while it is undefined. */
  readonly value: A | undefined
  readonly choices: ReadonlyArray<readonly [A, string]>
  readonly onChange: (value: A) => void
  readonly placeholder?: string
  readonly size?: SelectTriggerProps["size"]
  readonly disabled?: boolean
  readonly className?: string
}

/** A select over a short, fixed list of choices, each a value and its label. It is as wide as what is chosen. */
export function ChoiceSelect<A extends string>({
  label,
  value,
  choices,
  onChange,
  placeholder,
  size = "sm",
  disabled,
  className
}: ChoiceSelectProps<A>) {
  const select = useCallback((next: unknown) => {
    const choice = choices.find(([key]) => key === next)
    if (choice) onChange(choice[0])
  }, [choices, onChange])

  return (
    <Select value={value ?? null} onValueChange={select} {...(disabled === undefined ? {} : { disabled })}>
      <SelectTrigger aria-label={label} size={size} className={cn("w-fit max-w-full gap-3 font-medium", className)}>
        <span className="truncate">{choices.find(([key]) => key === value)?.[1] ?? placeholder}</span>
      </SelectTrigger>
      <SelectContent className="w-auto min-w-(--anchor-width)">
        {choices.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
