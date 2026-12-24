/**
 * The Ask sheet's entry, loaded after the first paint so it stays out of the startup bundle.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"

import { askSheetAtom } from "../../../atoms/askSheet.ts"
import { idle } from "../../../components/Deferred.tsx"

const AskSheetPanel = idle(() => import("./AskSheetPanel.tsx").then((module) => module.AskSheetPanel))

/**
 * Ask tide, in a sheet mounted once for every screen. The sheet loads once the browser is idle, or at once when Ask
 * opens before then.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AskSheet() {
  return <AskSheetPanel now={useAtomValue(askSheetAtom) !== null} />
}
