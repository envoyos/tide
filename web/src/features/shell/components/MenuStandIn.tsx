/**
 * The stand-in trigger a sidebar menu shows until its code loads, and what the menu takes over from it.
 * @stability unstable
 * @since 0.0.1
 */
import { buttonVariants } from "@envoyos/tide-ui/button"
import { cn } from "@envoyos/tide-ui/lib/cn"
import type { ReactNode, RefObject } from "react"

/**
 * What a sidebar menu, loaded after the first paint, takes over from its stand-in trigger: open at once when the
 * stand-in was pressed (`onPress`), and take focus when it held it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface MenuHandoff {
  readonly pressed: boolean
  readonly onPress: () => void
  readonly standIn: RefObject<HTMLButtonElement | null>
}

/**
 * Checks whether the stand-in holds focus as the menu replaces it. Read it while the menu first renders, before it
 * swaps, or the answer is lost.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const standInFocused = (handoff: MenuHandoff) =>
  handoff.standIn.current !== null && document.activeElement === handoff.standIn.current

/**
 * Draws a ghost menu trigger exactly as the menu's own, until the menu loads. Pressing it calls `onPress` to ask for
 * the menu.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function MenuStandIn({ standIn, size, className, onPress, children }: {
  readonly standIn: RefObject<HTMLButtonElement | null>
  readonly size: "sm" | "icon-sm"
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
      onClick={onPress}
      className={cn(buttonVariants({ variant: "ghost", size }), className)}
    >
      {children}
    </button>
  )
}
