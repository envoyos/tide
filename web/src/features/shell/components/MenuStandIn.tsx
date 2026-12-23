import { buttonVariants } from "@envoyos/tide-ui/button"
import { cn } from "@envoyos/tide-ui/lib/cn"
import type { ReactNode, RefObject } from "react"

/**
 * What a sidebar menu, loaded after the first paint, takes over from its stand-in trigger: open at once when the
 * stand-in was pressed (`onPress`), and take focus when it held it.
 */
export interface MenuHandoff {
  readonly pressed: boolean
  readonly onPress: () => void
  readonly standIn: RefObject<HTMLButtonElement | null>
}

/** Whether the stand-in holds focus as the menu replaces it; read while the menu first renders, before it swaps. */
export const standInFocused = (handoff: MenuHandoff) =>
  handoff.standIn.current !== null && document.activeElement === handoff.standIn.current

/** A ghost menu trigger drawn exactly as the menu's own, until the menu loads; pressing it asks for the menu. */
export function MenuStandIn({ standIn, size, label, className, onPress, children }: {
  readonly standIn: RefObject<HTMLButtonElement | null>
  readonly size: "sm" | "icon-sm"
  readonly label: string
  readonly className: string
  readonly onPress: () => void
  readonly children: ReactNode
}) {
  return (
    <button
      ref={standIn}
      type="button"
      aria-haspopup="menu"
      aria-expanded="false"
      aria-label={label}
      onClick={onPress}
      className={cn(buttonVariants({ variant: "ghost", size }), className)}
    >
      {children}
    </button>
  )
}
