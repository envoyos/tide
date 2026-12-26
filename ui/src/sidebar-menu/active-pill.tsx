import { motion, useReducedMotion } from "motion/react"

import { INSTANT, spring } from "../lib/motion.ts"

/** The fill behind the current page's row; it glides between the rows that share `pillId`. */
export function ActivePill({ pillId }: { readonly pillId: string }) {
  const reduced = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      layoutId={pillId}
      // Collapsing the rail or a group moves the button; only a change of active item should animate.
      layoutDependency={pillId}
      transition={reduced ? INSTANT : spring.layout}
      className="absolute inset-0 -z-10 rounded-[inherit] bg-accent-100"
    />
  )
}
