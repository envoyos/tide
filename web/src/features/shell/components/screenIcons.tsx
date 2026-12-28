/**
 * Each screen's icon, shared by the sidebar, the tab bar and the command palette.
 * @stability unstable
 * @since 0.0.1
 */
import {
  ActivityIcon,
  CalendarDaysIcon,
  ChartNoAxesCombinedIcon,
  HouseIcon,
  InboxIcon,
  LibraryIcon,
  type LucideIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon
} from "@envoyos/tide-ui/icons"

import type { ScreenPath } from "../model/navigation.ts"

/**
 * Icon for each screen path, wherever the screen is listed.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SCREEN_ICONS: Readonly<Record<ScreenPath, LucideIcon>> = {
  "/asks": SparklesIcon,
  "/home": HouseIcon,
  "/suggestions": InboxIcon,
  "/growth": ChartNoAxesCombinedIcon,
  "/calendar": CalendarDaysIcon,
  "/activity": ActivityIcon,
  "/library": LibraryIcon,
  "/people": UsersIcon,
  "/settings": SettingsIcon
}
