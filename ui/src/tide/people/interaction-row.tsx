import type { Interaction } from "@envoyos/tide-domain/people/Person"
import type { ActionKind } from "@envoyos/tide-domain/x/XAction"
import type { RenderProp } from "@ui-sdk/react/primitive"
import * as DateTime from "effect/DateTime"
import { ArrowDownLeftIcon, ArrowUpRightIcon } from "lucide-react"

import { unescapeText } from "@envoyos/tide-domain/x/XPost"
import { ItemLink, linkedRow } from "../../item.tsx"
import { cn } from "../../lib/cn.ts"
import { AccountAvatar, type AccountRef } from "../account-avatar.tsx"
import { formatInZone } from "../time-words.ts"

// What capture records of theirs, and the present-tense names X's own requests use for the same.
const THEIRS: Readonly<Record<string, string>> = {
  liked: "liked a post of",
  replied: "replied to",
  followed: "followed",
  quoted: "quoted",
  mentioned: "mentioned",
  reposted: "reposted",
  like: "liked a post of",
  repost: "reposted",
  follow: "followed",
  reply: "replied to",
  quote: "quoted",
  mention: "mentioned"
}

// Every action an account takes on X: a kind added there must be worded here.
const OURS: Readonly<Record<ActionKind, string>> = {
  post: "posted about them",
  reply: "replied to them",
  quote: "quoted them",
  like: "liked their post",
  unlike: "unliked their post",
  repost: "reposted them",
  unrepost: "undid a repost of them",
  bookmark: "bookmarked their post",
  unbookmark: "removed a bookmark on their post",
  follow: "followed them",
  unfollow: "unfollowed them",
  share: "shared their post",
  deletePost: "deleted a post",
  notInterested: "marked their post not interested"
}

/**
 * One exchange with a person, as a sentence from where the user stands: "They replied to @maya", "@maya liked their
 * post". A kind tide has no words for yet reads "They interacted with @maya" or "@maya interacted with them", never
 * its raw name.
 */
export const interactionSentence = (interaction: Pick<Interaction, "direction" | "kind">, handle: string): string =>
  interaction.direction === "fromThem" ?
    `They ${THEIRS[interaction.kind] ?? "interacted with"} @${handle}` :
    `@${handle} ${
      Object.hasOwn(OURS, interaction.kind) ? OURS[interaction.kind as ActionKind] : "interacted with them"
    }`

/**
 * One exchange between a person and one of the user's accounts: which way it went (an arrow in from them, out from
 * the account), what it was, the words of a reply or the post's opening, and its day on the owner's clock
 * (`timeZone`). With `link` it opens the post.
 */
export function InteractionRow({
  interaction,
  account,
  link,
  timeZone,
  className
}: {
  readonly interaction: Interaction
  readonly account: AccountRef
  readonly link?: RenderProp
  /** The owner's time zone, for its day. */
  readonly timeZone: string
  readonly className?: string
}) {
  const incoming = interaction.direction === "fromThem"
  const at = DateTime.toDate(interaction.at)
  const words = interaction.text ??
    (interaction.post === null || interaction.post === undefined ? null : unescapeText(interaction.post.post.text))
  const Arrow = incoming ? ArrowDownLeftIcon : ArrowUpRightIcon

  return (
    <li
      data-slot="interaction-row"
      data-direction={interaction.direction}
      className={cn(
        "relative grid grid-cols-[32px_minmax(0,1fr)_auto] items-start gap-3 py-3",
        link !== undefined && linkedRow.row,
        className
      )}
    >
      {link === undefined ? null : (
        <ItemLink
          render={link}
          aria-label={`Open: ${interactionSentence(interaction, account.handle)}`}
          className={linkedRow.link}
        />
      )}
      <span
        className={cn(
          "relative grid size-8 place-items-center rounded-[10px]",
          incoming ? "bg-accent-100 text-accent-700 dark:text-accent" : "bg-bg-3 text-icon-strong"
        )}
      >
        <Arrow aria-hidden="true" className="size-4" strokeWidth={2} />
        <AccountAvatar
          account={account}
          size="xs"
          className="absolute -end-1.5 -bottom-1.5 size-4 text-[8px] ring-2 ring-(--surface,var(--color-bg))"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-[14px] leading-5 font-medium text-fg">{interactionSentence(interaction, account.handle)}</p>
        {words === null ? null : <p className="line-clamp-2 text-[13px] leading-[18px] text-fg-muted">{words}</p>}
      </div>
      <time dateTime={at.toISOString()} className="pt-px text-[13px] leading-5 whitespace-nowrap text-fg-muted tabular">
        {formatInZone(at, "d MMM", timeZone)}
      </time>
    </li>
  )
}
