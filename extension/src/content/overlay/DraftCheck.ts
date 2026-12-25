/**
 * Checking the draft in X's composer. The draft is read only here, when the person asks.
 * @stability unstable
 * @since 0.0.1
 */
import type { DraftNote } from "@envoyos/tide-domain/api/AskApi"
import * as Effect from "effect/Effect"
import { ask } from "../../protocol/Background.ts"
import { orProblem } from "./Problem.ts"
import { allowed, editorFor } from "./Selectors.ts"

const said = (status: string, notes: ReadonlyArray<DraftNote> = []) => ({ status, notes })

// The page became private, or X took the composer away: nothing is shown.
const NOTHING = said("")

/**
 * Asks tide for notes on the draft beside X's submit `button`. Succeeds with the notes, or with what to tell the person
 * when there are none.
 * @stability unstable
 * @category requests
 * @since 0.0.1
 */
export const checkDraft = Effect.fnUntraced(function*(button: Element) {
  if (!allowed(button)) return NOTHING
  const editor = editorFor(button)
  if (!editor) return NOTHING
  const text = editor.innerText.trim()
  if (!text) return said("Write something first.")
  if (text.length > 25000) return said("Check up to 25,000 characters at a time.")

  const view = yield* ask({ type: "overlayRead", postIds: [], handles: [] })
  if (!allowed(button) || !allowed(editor)) return NOTHING
  const account = view?.viewer ?? (view?.accounts.length === 1 ? view.accounts[0]?.id : null)
  if (!account) return said("Open the account in tide before checking this draft.")

  const { notes } = yield* ask({ type: "askCheck", account, text }).pipe(Effect.flatMap(orProblem))
  if (!allowed(button)) return NOTHING
  return notes.length === 0 ? said("No notes on this draft.") : said("", notes)
})
