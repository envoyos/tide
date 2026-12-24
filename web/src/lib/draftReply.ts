/**
 * A reply the user drafts themselves from a post they read (Library, People): what the form takes, and the suggestion
 * it becomes in the inbox.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId, type XPostId } from "@envoyos/tide-domain/Ids"
import type { SuggestionInput } from "@envoyos/tide-domain/suggestions/Suggestion"
import { POST_LIMIT, postLength, PREMIUM_POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"
import * as Schema from "effect/Schema"

/**
 * The draft form: which account replies, and its words.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const DraftReply = Schema.Struct({
  account: AccountId,
  text: Schema.String.check(
    Schema.makeFilter((text) => text.trim() !== "" || "Write the reply first."),
    // The longest ready reply a suggestion keeps.
    Schema.isMaxLength(PREMIUM_POST_LIMIT)
  )
})

/**
 * The draft form's values.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type DraftReply = typeof DraftReply.Type

/**
 * Builds the suggestion a draft becomes: a reply to `target`, its text trimmed as the angle; a text past an angle's 280
 * characters is kept whole as the ready reply, its start as the angle. The server sets its expiry.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const replyInput = (draft: DraftReply, target: XPostId): SuggestionInput => {
  const text = draft.text.trim()
  const angle = text.slice(0, POST_LIMIT).replace(/[\uD800-\uDBFF]$/, "").trim()

  return {
    account: draft.account,
    kind: "reply",
    draft: text.length <= POST_LIMIT
      ? { kind: "reply", angle: text }
      : { kind: "reply", angle, text },
    targetPostId: target
  }
}

/**
 * Picks the account that replies: the one picked while it is still offered, else the preferred one, else the first. The
 * offered accounts can change while the form is open, when one is archived or the sidebar's scope changes. `accounts`
 * must not be empty.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const replyingAs = (
  accounts: ReadonlyArray<{ readonly id: AccountId }>,
  picked: AccountId | undefined,
  preferred: AccountId | undefined
): AccountId => [picked, preferred].find((id) => accounts.some((account) => account.id === id)) ?? accounts[0]!.id

/**
 * Counts the characters a trimmed reply has left before X's limit; negative past it.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const charactersLeft = (text: string, limit = POST_LIMIT): number => limit - postLength(text.trim())
