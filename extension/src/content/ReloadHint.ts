/**
 * The one thing tide asks of an open page of X that a reloaded extension can't take over: to load it again. Without
 * Effect: the relay runs on every page of X.
 * @stability unstable
 * @since 0.0.1
 */
import { isPrivatePage } from "@envoyos/tide-x/Pages"

/**
 * Shows "Reload this tab" at the bottom of the page until the person presses it, closes it, goes to a private page or
 * X drops it. Drafts in X stay as they are.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const offerReload = (): void => {
  if (isPrivatePage(location.pathname)) return

  const hint = document.createElement("div")
  // A deeper blue than X's: white 13px text on #1d9bf0 reads 3.0:1, and text needs 4.5:1.
  hint.style.cssText =
    "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:2147483645;display:flex;background:#1679bd;border-radius:20px"

  const button = (label: string, name: string, press: () => void) => {
    const element = document.createElement("button")
    element.type = "button"
    element.textContent = label
    element.ariaLabel = name
    element.style.cssText =
      "background:none;color:#fff;font:600 13px system-ui;padding:9px 14px;border:0;border-radius:20px;cursor:pointer"
    element.onclick = press
    hint.append(element)
  }
  button("Reload this tab", "Reload this tab to reconnect tide", () => location.reload())
  button("✕", "Dismiss", () => hint.remove())
  document.body.append(hint)

  const timer = setInterval(() => {
    if (hint.isConnected && !isPrivatePage(location.pathname)) return
    clearInterval(timer)
    hint.remove()
  }, 500)
}
