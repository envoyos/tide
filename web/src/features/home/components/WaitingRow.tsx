/**
 * One person waiting on the owner, as Home lists them.
 * @stability unstable
 * @since 0.0.1
 */
import { postUrl } from "@envoyos/tide-domain/notifications/Messages"
import type { WaitingPerson } from "@envoyos/tide-domain/people/Person"
import { unescapeText } from "@envoyos/tide-domain/x/XPost"
import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { CheckIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { ItemLink, itemVariants } from "@envoyos/tide-ui/item"
import { avatarSource } from "@envoyos/tide-ui/tide/post/media-sources"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"
import { useCallback } from "react"

import { useAskAbout } from "../../../hooks/useAskAbout.ts"
import { useWaitingDone } from "../../../hooks/useWaitingDone.ts"
import { appName } from "../../../lib/session/identity.ts"

/**
 * Shows who waits, how long since `now` and their post, which the row opens on X, with Ask and Done. `to` names the
 * account they wrote to, where there is more than one. Done marks the conversation handled.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function WaitingRow({ entry, to, now }: {
  readonly entry: WaitingPerson
  readonly to: string | null
  readonly now: number
}) {
  const { person, post: { post } } = entry
  // Neither its links nor whom it answers, which the row already says.
  const said = unescapeText(post.text).replace(/https?:\/\/t\.co\/\w+/g, "").replace(/^\s*(@\w+\s+)+/, "").trim()
  const ask = useAskAbout(post.id, entry.accountId)
  const markDone = useWaitingDone()
  const done = useCallback(() => markDone(entry), [entry, markDone])
  const format = useFormat()

  return (
    <article data-slot="item" className={itemVariants({ interactive: true, className: "items-start" })}>
      <Avatar
        name={person.name}
        size="md"
        {...(person.avatarUrl === null ? {} : { src: avatarSource(person.avatarUrl, 36) })}
      />
      <div className="@container grid min-w-0 flex-1 gap-0.5">
        <h3 className="flex min-w-0 items-baseline gap-1.5 text-[13px] leading-5 text-fg-muted">
          <ItemLink
            href={postUrl(post.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-[15px] font-semibold text-fg"
          >
            {person.name}
          </ItemLink>
          {to === null ? null : <span className="truncate @max-[340px]:hidden">to @{to}</span>}
          <span className="shrink-0 tabular">{format.age(entry.waitingSince.epochMilliseconds, now)}</span>
        </h3>
        <p className="line-clamp-2 text-[15px] leading-[21px] text-fg [overflow-wrap:anywhere]">
          {said || "View post on X"}
        </p>
      </div>
      <div className="relative z-10 flex shrink-0 self-center">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button variant="ghost" size="icon-sm" onClick={ask} aria-label={`Ask about @${person.handle}'s post`} />
            }
          >
            <SparklesIcon aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Ask {appName}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="ghost" size="icon-sm" onClick={done} aria-label={`Done with @${person.handle}`} />}
          >
            <CheckIcon aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Done</TooltipContent>
        </Tooltip>
      </div>
    </article>
  )
}
