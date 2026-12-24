/**
 * Memory moves with a buzz, and a toast when one fails.
 * @stability unstable
 * @since 0.0.1
 */
import { useHaptics } from "@envoyos/tide-ui/haptics"
import { toast } from "@envoyos/tide-ui/toast"
import * as Exit from "effect/Exit"
import { useCallback } from "react"

import { type MemoryMove, memoryMoveAtom } from "../atoms/memory.ts"
import { useIsolatedWrite } from "./useIsolatedWrite.ts"

/**
 * Makes a memory move: a light buzz when it lands; a buzz and a toast saying what failed when it doesn't. Answers
 * whether it landed. Each move runs on its own, so overlapping moves each answer for themselves.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useMemoryMove(): (move: MemoryMove, failed: string) => Promise<boolean> {
  const move = useIsolatedWrite(memoryMoveAtom)
  const haptic = useHaptics()

  return useCallback((next: MemoryMove, failed: string) =>
    move(next).then((exit) => {
      if (Exit.isSuccess(exit)) {
        haptic("light")
        return true
      }

      haptic("error")
      toast.error({ title: failed, description: "Memory may not have changed. Check it before you try again." })
      return false
    }), [haptic, move])
}
