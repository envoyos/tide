/**
 * The phone's tab bar.
 * @stability unstable
 * @since 0.0.1
 */
import { useHaptics } from "@envoyos/tide-ui/haptics"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { Menu01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link, useRouterState } from "@tanstack/react-router"
import { useCallback } from "react"

import { isAt, type Screen, VIEWS } from "../model/navigation.ts"
import { SCREEN_ICONS } from "./screenIcons.tsx"

const tab =
  "relative flex h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md outline-none select-none focus-ring active:bg-hover"
const tabLabel = "max-w-full truncate text-[10px] leading-3 font-medium"

/**
 * Shows the phone's tab bar: the main views, with `waitingCount` on Suggestions, and a Menu button that calls `onMenu`.
 * Hidden from medium widths up.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function BottomTabs(
  { waitingCount, onMenu }: { readonly waitingCount: number | undefined; readonly onMenu: () => void }
) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  return (
    <nav
      aria-label="Views"
      className="fixed inset-x-0 bottom-0 z-30 flex gap-1 bg-bg/90 h-[calc(56px+env(safe-area-inset-bottom))] px-2 pt-1 pb-[env(safe-area-inset-bottom)] shadow-[inset_0_1px_0_var(--color-hairline)] backdrop-blur-xl md:hidden"
    >
      {VIEWS.map((screen) => (
        <Tab
          key={screen.to}
          screen={screen}
          active={isAt(pathname, screen.to)}
          count={screen.to === "/suggestions" ? waitingCount : undefined}
        />
      ))}
      <button type="button" className={cn(tab, "text-fg-muted")} onClick={onMenu}>
        <TabIcon icon={Menu01Icon} active={false} />
        <span className={tabLabel}>Menu</span>
      </button>
    </nav>
  )
}

function Tab(
  { screen, active, count }: { readonly screen: Screen; readonly active: boolean; readonly count: number | undefined }
) {
  const haptic = useHaptics()
  const press = useCallback(() => haptic("selection"), [haptic])

  return (
    <Link
      to={screen.to}
      onClick={press}
      aria-current={active ? "page" : undefined}
      className={cn(tab, active ? "text-fg" : "text-fg-muted")}
    >
      <TabIcon icon={SCREEN_ICONS[screen.to]} active={active} />
      <span className={tabLabel}>{screen.label}</span>
      {count === undefined || count === 0 ? null : (
        <span
          aria-label={`${count} waiting`}
          className="absolute top-0.5 left-[calc(50%+8px)] flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-solid px-1 text-[10px] font-semibold text-white tabular"
        >
          {count}
        </span>
      )}
    </Link>
  )
}

function TabIcon({ icon, active }: { readonly icon: typeof Menu01Icon; readonly active: boolean }) {
  return (
    <span className="relative grid h-7 w-11 place-items-center">
      {active ?
        (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-bg-3"
          />
        ) :
        null}
      <HugeiconsIcon
        icon={icon}
        aria-hidden="true"
        className="relative size-[22px]"
        strokeWidth={active ? 2.25 : 1.75}
      />
    </span>
  )
}
