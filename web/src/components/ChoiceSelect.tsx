/**
 * A select for a short, fixed list of choices.
 * @stability unstable
 * @since 0.0.1
 */
import { Select, SelectContent, SelectItem, SelectTrigger } from "@envoyos/tide-ui/select"
import { useCallback } from "react"

/**
 * Shows a compact select over `choices`, each a value and its label, named by `label` for screen readers. `placeholder`
 * shows while `value` is undefined, and a pick outside the choices is ignored.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ChoiceSelect<A extends string>({ label, value, choices, onChange, placeholder }: {
  readonly label: string
  readonly value: A | undefined
  readonly choices: ReadonlyArray<readonly [A, string]>
  readonly onChange: (value: A) => void
  readonly placeholder?: string
}) {
  const select = useCallback((next: unknown) => {
    const choice = choices.find(([key]) => key === next)
    if (choice) onChange(choice[0])
  }, [choices, onChange])

  return (
    <Select value={value ?? null} onValueChange={select}>
      <SelectTrigger
        aria-label={label}
        size="sm"
        className="h-9 w-fit max-w-full gap-3 rounded-xl border border-divider bg-bg [.settings-surface_&]:bg-field ps-3.5 pe-3 text-[14px] font-medium shadow-none"
      >
        <span className="truncate">{choices.find(([key]) => key === value)?.[1] ?? placeholder}</span>
      </SelectTrigger>
      <SelectContent>
        {choices.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
