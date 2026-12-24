/**
 * Settings changes that show at once and settle when the server answers.
 * @stability unstable
 * @since 0.0.1
 */
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { toast } from "@envoyos/tide-ui/toast"
import * as Exit from "effect/Exit"
import { useCallback, useRef, useState } from "react"

import { updateSettingsAtom } from "../../../atoms/settings.ts"
import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import {
  emptyOverlay,
  overlaySettled,
  overlayStarted,
  type SettingsChange,
  shownSettings
} from "../model/settingsOverlay.ts"

/**
 * A change to the settings, as `useSettingsChange` takes it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type { SettingsChange }

/**
 * The user's `saved` settings with a way to change them that shows at once: the change is laid over what the server
 * said until it answers, then the server's answer shows until the settings are read again. A refused change is taken
 * back with a toast. Changes made in quick succession each stand on their own; build the next change from the
 * `settings` returned here, not from `saved`.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useSettingsChange(saved: Settings): {
  readonly settings: Settings
  readonly change: (change: SettingsChange) => Promise<boolean>
} {
  const update = useIsolatedWrite(updateSettingsAtom)
  const [overlay, setOverlay] = useState(emptyOverlay)
  const latest = useRef(saved)
  latest.current = saved
  const ids = useRef(0)

  const change = useCallback((next: SettingsChange) => {
    const id = ++ids.current
    setOverlay((before) => overlayStarted(before, id, next))

    return update(next).then((exit) => {
      setOverlay((before) => overlaySettled(before, id, Exit.isSuccess(exit) ? exit.value : null, latest.current))
      if (Exit.isSuccess(exit)) return true

      toast.error({ title: "That wasn't saved", description: "Try again in a moment." })
      return false
    })
  }, [update])

  return { settings: shownSettings(saved, overlay), change }
}
