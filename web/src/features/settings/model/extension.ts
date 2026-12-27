/**
 * The extension as this page finds it in the browser: whether it is installed, and the page it opens to connect.
 * @stability unstable
 * @since 0.1.0
 */
import { extensionId } from "@envoyos/tide-domain/Contract"
import { formatPairingCode, type PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { version } from "../../../../package.json"

// The one page of the extension a website may read or open. The extension's id is fixed, so its address is too.
const CONNECT_PAGE = `chrome-extension://${extensionId}/connect.html`

/**
 * Where the extension of this server's release is downloaded.
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const extensionDownload = `https://github.com/envoyos/tide/releases/download/v${version}/extension.zip`

/**
 * Whether the extension is installed in this browser, looked up again whenever the person comes back to the page: they
 * may have just installed it. Browsers without `chrome-extension:` addresses have none.
 * @stability unstable
 * @category atoms
 * @since 0.1.0
 */
export const extensionInstalledAtom = Atom.make(
  Effect.tryPromise(() => fetch(CONNECT_PAGE)).pipe(Effect.map(({ ok }) => ok), Effect.orElseSucceed(() => false))
).pipe(Atom.refreshOnWindowFocus)

/**
 * Opens the extension's own page with this server's `address` and `code`, where the person's one press connects it. The
 * code goes in the hash, which no server or extension of another origin sees. False when the browser blocked the tab.
 * @stability unstable
 * @category commands
 * @since 0.1.0
 */
export const openConnectPage = (address: string, code: PairingCode): boolean =>
  window.open(`${CONNECT_PAGE}#${new URLSearchParams({ address, code: formatPairingCode(code) })}`) !== null
