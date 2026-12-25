/**
 * Putting an angle in X's composer, or on the clipboard when that can't be done. Nothing here submits a post.
 * @stability unstable
 * @since 0.0.1
 */
import type { Angle } from "@envoyos/tide-domain/ask/Angles"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import * as Effect from "effect/Effect"
import { allowed, articleOf, X } from "./Selectors.ts"

/** The first element matching `selector` that wasn't there before; `null` after three seconds or on a private page. */
const waitForNew = (selector: string, existing: ReadonlySet<Element>) =>
  Effect.callback<HTMLElement | null>((resume) => {
    const stop = () => {
      observer.disconnect()
      clearTimeout(timer)
    }
    const finish = (element: HTMLElement | null) => {
      stop()
      resume(Effect.succeed(element))
    }
    const search = () => {
      if (isPrivatePage(location.pathname)) return finish(null)
      const found = [...document.querySelectorAll<HTMLElement>(selector)].find((element) =>
        allowed(element) && !existing.has(element)
      )
      if (found) finish(found)
    }
    const observer = new MutationObserver(search)
    const timer = setTimeout(finish, 3000, null)
    observer.observe(document.body, { childList: true, subtree: true })
    search()
    return Effect.sync(stop)
  })

// Never read the editor to verify an insertion. A native insert reports whether the editor accepted the command.
const insert = (editor: HTMLElement, text: string) => {
  if (!allowed(editor)) return false
  editor.focus()
  if (document.activeElement !== editor) return false
  const before = new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertText", data: text })
  if (!editor.dispatchEvent(before) || !allowed(editor) || document.activeElement !== editor) return false
  return document.execCommand("insertText", false, text)
}

const copy = (angle: Angle) =>
  Effect.suspend(() =>
    isPrivatePage(location.pathname)
      ? Effect.succeed(null)
      : Effect.tryPromise(() => navigator.clipboard.writeText(angle.parts?.join("\n\n") ?? angle.text)).pipe(
        Effect.match({
          onSuccess: () => "Copied. Paste into X and review before posting.",
          onFailure: () => "Select and copy the text here, then paste it into X."
        })
      )
  )

/**
 * Opens a composer for `angle` and fills it, or copies the text. It never submits or replaces an existing draft, and
 * interrupting it leaves X as it is by then. Succeeds with what to tell the person; `null` on a private page.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const fill = Effect.fnUntraced(function*(postId: XPostId, angle: Angle) {
  const article = articleOf(postId)
  if (article && (angle.kind === "reply" || angle.kind === "quote")) {
    const trigger = article.querySelector<HTMLElement>(angle.kind === "quote" ? X.repost : X.reply)
    if (trigger && allowed(trigger) && !trigger.closest(X.submit)) {
      const editors = new Set(document.querySelectorAll(X.editor))
      const menu = new Set(document.querySelectorAll(X.quote))
      trigger.click()
      if (angle.kind === "quote") {
        const quote = yield* waitForNew(X.quote, menu)
        if (quote && allowed(quote) && !quote.closest(X.submit)) quote.click()
        else return yield* copy(angle)
      }
      const editor = yield* waitForNew(X.editor, editors)
      if (editor && insert(editor, angle.text)) return "Draft filled. Review it in X before posting."
    }
  }
  return yield* copy(angle)
})
