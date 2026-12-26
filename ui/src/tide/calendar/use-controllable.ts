import { useCallback, useState } from "react"

/** A value the parent may hold, kept here while it does not; either way the parent hears of a change. */
export function useControllable<A>(value: A | undefined, initial: () => A, onChange: ((value: A) => void) | undefined) {
  const [own, setOwn] = useState(initial)
  const set = useCallback((next: A) => {
    setOwn(next)
    onChange?.(next)
  }, [onChange])
  return [value ?? own, set] as const
}
