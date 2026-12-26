/**
 * Marking people done in the waiting lists, with Undo before the server hears of it.
 * @stability unstable
 * @since 0.0.1
 */
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import type { WaitingPerson } from "@envoyos/tide-domain/people/Person"
import { useHaptics } from "@envoyos/tide-ui/haptics"
import { toast } from "@envoyos/tide-ui/toast"
import * as Exit from "effect/Exit"
import type * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { use, useCallback, useEffect } from "react"

import { leavingWaitingAtom, markDoneAtom, waitingKey } from "../atoms/waiting.ts"
import { writeIsolated } from "../lib/isolatedWrite.ts"
import type { HeldDone } from "../lib/session/heldDones.ts"
import { heldDonesAtom } from "../lib/session/session.ts"

// The server can't take a Done back, so it is told only once Undo is no longer offered: the toast's time, and a little.
const UNDO_MS = 6_000

type Registry = AtomRegistry.AtomRegistry

const hide = (registry: Registry, key: string, hidden: boolean) =>
  registry.update(leavingWaitingAtom, (keys): Readonly<Record<string, true>> => {
    const { [key]: _, ...others } = keys

    return hidden ? { ...others, [key]: true as const } : others
  })

// Tells the server; if it refuses, the person comes back on the list with a line saying so.
const tell = (registry: Registry, key: string, done: HeldDone, failed: () => void) =>
  void writeIsolated(registry, () => markDoneAtom(key), { accountId: done.accountId, xUserId: done.xUserId }).then(
    (exit) => {
      if (Exit.isSuccess(exit)) return

      hide(registry, key, false)
      failed()
      toast.error({
        title: "Couldn't mark it done",
        description: `@${done.handle} is back on the list. Try again in a moment.`
      })
    }
  )

/**
 * Marks a person done for an account: they leave every waiting list at once, with Undo in the toast. The server is told
 * after Undo's time, or at once when the page goes away; if it refuses, they come back with a line saying so.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useWaitingDone(): (waiting: WaitingPerson) => void {
  const registry = use(RegistryContext)
  const haptic = useHaptics()

  return useCallback((waiting: WaitingPerson) => {
    const key = waitingKey(waiting)
    const done: HeldDone = { accountId: waiting.accountId, xUserId: waiting.person.id, handle: waiting.person.handle }
    const dones = registry.get(heldDonesAtom)
    const undo = () => {
      // Too late once the server was told: it has no way back.
      if (dones.release(key)) hide(registry, key, false)
    }

    hide(registry, key, true)
    haptic("light")
    dones.hold(key, done, UNDO_MS, () => tell(registry, key, done, () => haptic("error")))
    toast.success({
      title: `Done with @${waiting.person.handle}`,
      description: "They show again if they write to you again.",
      action: { label: "Undo", onAction: undo }
    })
  }, [haptic, registry])
}

/**
 * Sends the Dones the last session in this tab kept when it ended before they were sent. Mount once, signed in.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useSendKeptDones(): void {
  const registry = use(RegistryContext)

  useEffect(() => {
    for (const { key, done } of registry.get(heldDonesAtom).takeKept(Date.now())) {
      hide(registry, key, true)
      tell(registry, key, done, () => {})
    }
  }, [registry])
}
