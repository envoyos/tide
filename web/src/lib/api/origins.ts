/**
 * Where Tide's links point: the API, the account site, sign-in and Console's pages. In local development they point at
 * the local preview servers instead.
 * @stability unstable
 * @since 0.0.1
 */
import { origins } from "@envoyos/react/Branding"

const local = import.meta.env.DEV && location.hostname === "localhost"
const hosts = origins("app")
const consoleOrigin = local ? "http://localhost:4004" : hosts.console
const appQuery = local ? "?preview=workspace&app=tide" : "?app=tide"

/**
 * The app's name, for links that name it.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export { appName } from "../session/identity.ts"

/**
 * The API's origin, which is the page's own.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const apiOrigin = location.origin

/**
 * The account site, for switching accounts.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const accountUrl = local ? "http://localhost:4001/auth?preview" : hosts.account

/**
 * Console's AI providers page.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const providersUrl = consoleOrigin + "/providers" + (local ? "?preview=workspace" : "")

/**
 * Console's models page.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const profilesUrl = consoleOrigin + "/models" + (local ? "?preview=workspace" : "")

/**
 * Console's AI access page, opened on Tide.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const setupUrl = consoleOrigin + "/ai-access" + appQuery

/**
 * Console's budgets page, opened on Tide.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const budgetsUrl = consoleOrigin + "/budgets" + appQuery

/**
 * Console's notifications page.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const notificationsUrl = consoleOrigin + "/notifications" + (local ? "?preview=workspace" : "")

/**
 * Console's MCP page.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const mcpUrl = consoleOrigin + "/mcp" + (local ? "?preview=workspace" : "")

/**
 * Where signing in starts; the preview in local development.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const loginUrl = local ? "/?preview" : apiOrigin + "/auth/login"
