/**
 * One conversation waiting on the owner, as Home lists it.
 * @stability unstable
 * @since 0.0.1
 */
import { postUrl } from "@envoyos/tide-domain/notifications/Messages"
import type { WaitingPerson } from "@envoyos/tide-domain/people/Person"
import { unescapeText } from "@envoyos/tide-domain/x/XPost"
import { Button } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { CheckIcon, ExternalLinkIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { AccountAvatar, type AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { PersonChip } from "@envoyos/tide-ui/tide/people/person-chip"
import { useCallback } from "react"

import { usePersonLink } from "../../../components/RouteLinks.tsx"
import { useAskAbout } from "../../../hooks/useAskAbout.ts"
import { useWaitingDone } from "../../../hooks/useWaitingDone.ts"

/**
 * A person waiting on a reply: who, how long since `date`, their post (which opens on X) and the account
 * it is for, with Ask, Open on X and Done. Done marks the conversation handled.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Conversation(
  { entry, account, date }: { readonly entry: WaitingPerson; readonly account: AccountRef; readonly date: Date }
) {
  const ask = useAskAbout(entry.post.post.id, entry.accountId)
  const markDone = useWaitingDone()
  const done = useCallback(() => markDone(entry), [entry, markDone])
  const link = usePersonLink(entry.person.handle)
  const format = useFormat()

  return (
    <article className="grid min-w-0 gap-1 py-3">
      <div className="flex items-center justify-between gap-2">
        <PersonChip person={entry.person} size="md" link={link} />
        <span className="shrink-0 text-[13px] text-fg-muted">
          {format.age(entry.waitingSince.epochMilliseconds, date)}
        </span>
      </div>
      <div className="@container ml-[46px] grid min-w-0 gap-1">
        <a
          href={postUrl(entry.post.post.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="line-clamp-3 rounded-sm text-[15px] leading-[21px] [overflow-wrap:anywhere] hover:underline focus-ring"
        >
          {unescapeText(entry.post.post.text).replace(/https?:\/\/t\.co\/\w+/g, "").trim() || "View post on X"}
        </a>
        <div className="flex flex-wrap items-center gap-1 text-[13px] text-fg-muted">
          <span className="mr-auto flex min-w-0 flex-1 items-center gap-1.5 pr-1">
            <AccountAvatar account={account} size="xs" />
            <span className="truncate">@{account.handle}</span>
          </span>
          <Button
            className="@max-[390px]:size-9 @max-[390px]:p-0"
            variant="ghost"
            size="sm"
            onClick={ask}
            aria-label={`Ask about @${entry.person.handle}'s post`}
          >
            <SparklesIcon />
            <span className="@max-[390px]:sr-only">Ask</span>
          </Button>
          <a
            href={postUrl(entry.post.post.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1 rounded-full px-2 font-medium hover:bg-hover hover:text-accent-700 focus-ring"
          >
            <span className="@max-[390px]:sr-only">Open on X</span>
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
          </a>
          <Button
            className="@max-[390px]:size-9 @max-[390px]:p-0"
            variant="ghost"
            size="sm"
            onClick={done}
            aria-label={`Done with @${entry.person.handle}`}
          >
            <CheckIcon />
            <span className="@max-[390px]:sr-only">Done</span>
          </Button>
        </div>
      </div>
    </article>
  )
}
