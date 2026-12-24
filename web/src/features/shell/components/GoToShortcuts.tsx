/**
 * Go-to key sequences for each screen that has one.
 * @stability unstable
 * @since 0.0.1
 */
import { useHotkeys } from "@tanstack/react-hotkeys"
import { useNavigate } from "@tanstack/react-router"
import { useMemo } from "react"

import { SCREENS } from "../model/navigation.ts"

/**
 * Binds G then a screen's key (H for Home, C for Calendar, and so on), outside a text field, to go to that screen.
 * Renders nothing.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function GoToShortcuts() {
  const navigate = useNavigate()
  const hotkeys = useMemo(
    () =>
      SCREENS.flatMap((screen) =>
        screen.hotkey === undefined ? [] : [{
          hotkey: screen.hotkey,
          callback: () => void navigate({ to: screen.to }),
          options: { meta: { name: `Go to ${screen.label}` } }
        }]
      ),
    [navigate]
  )
  useHotkeys(hotkeys)

  return null
}
