/**
 * Each screen's icon, shared by the sidebar, the tab bar and the command palette.
 * @stability unstable
 * @since 0.0.1
 */
import {
  Activity01Icon,
  AiMagicIcon,
  Analytics01Icon,
  Calendar03Icon,
  Home01Icon,
  InboxIcon,
  LibraryIcon,
  Settings01Icon,
  UserGroupIcon
} from "@hugeicons/core-free-icons"

import type { ScreenPath } from "../model/navigation.ts"

/**
 * Icon for each screen path, wherever the screen is listed.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SCREEN_ICONS: Readonly<Record<ScreenPath, typeof Home01Icon>> = {
  "/asks": AiMagicIcon,
  "/home": Home01Icon,
  "/suggestions": InboxIcon,
  "/growth": Analytics01Icon,
  "/calendar": Calendar03Icon,
  "/activity": Activity01Icon,
  "/library": LibraryIcon,
  "/people": UserGroupIcon,
  "/settings": Settings01Icon
}
