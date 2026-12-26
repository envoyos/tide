import type { RefObject } from "react"

/** Focuses what `selector` finds in `ref` once the next frame has drawn it. */
export const focusLater = (ref: RefObject<HTMLElement | null>, selector: string) =>
  requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(selector)?.focus())
