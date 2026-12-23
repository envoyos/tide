import { useAtomValue } from "@effect/atom-react/Hooks"
import { askSheetAtom } from "../../../atoms/askSheet.ts"
import { idle } from "../../../components/Deferred.tsx"

const AskSheetPanel = idle(async () => (await import("./AskSheetPanel.tsx")).AskSheetPanel)

/**
 * Ask tide, in a sheet mounted once for every screen. The sheet loads once the browser is idle, or at once when Ask
 * opens before then.
 */
export function AskSheet() {
  return <AskSheetPanel now={useAtomValue(askSheetAtom) !== null} />
}
