/**
 * The people waiting for a reply from one account.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { postUrl } from "@envoyos/tide-domain/notifications/Messages"
import type { WaitingPerson } from "@envoyos/tide-domain/people/Person"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { ChoiceSelect } from "@envoyos/tide-ui/choice-select"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { waitingWords } from "@envoyos/tide-ui/format"
import { CheckIcon, ExternalLinkIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { StandingBadges } from "@envoyos/tide-ui/tide/people/standing-badges"
import { AnsweredPost } from "@envoyos/tide-ui/tide/replies/reply-row"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo, useState } from "react"

import { settingsAtom } from "../../../atoms/settings.ts"
import { openSuggestionsAtom } from "../../../atoms/suggestions.ts"
import { waitingAtom } from "../../../atoms/waiting.ts"
import { DraftReplyDialog } from "../../../components/DraftReplyDialog.tsx"
import { PersonLink } from "../../../components/RouteLinks.tsx"
import { SuggestionRowWithMoves } from "../../../components/SuggestionRowWithMoves.tsx"
import { useAskAbout } from "../../../hooks/useAskAbout.ts"
import { useNow } from "../../../hooks/useNow.ts"
import { useWaitingDone } from "../../../hooks/useWaitingDone.ts"
import { type PeopleSearch, QUEUE, replyQueue } from "../model/lists.ts"
import { Reciprocity } from "./Reciprocity.tsx"

const orders = QUEUE.map((key) => [key, key] as const)

function Conversation(
  { waiting, account, timeZone, now, search }: {
    readonly waiting: WaitingPerson
    readonly account: Account
    readonly timeZone: string
    readonly now: Date
    readonly search: PeopleSearch
  }
) {
  const open = useAtomValue(openSuggestionsAtom(account.id))
  const retry = useAtomRefresh(openSuggestionsAtom(account.id))
  const suggestion = AsyncResult.isSuccess(open)
    ? open.value.items.find((item) => item.id === waiting.suggestionId)
    : undefined

  const ask = useAskAbout(waiting.post.post.id, account.id)
  const mark = useWaitingDone()
  const done = useCallback(() => mark(waiting), [mark, waiting])

  const [writing, setWriting] = useState(false)
  const write = useCallback(() => setWriting(true), [])
  const close = useCallback(() => setWriting(false), [])

  const accounts = useMemo(() => [account], [account])
  const { circle, reply } = waiting.standing

  return (
    <article className="grid min-w-0 gap-3 border-b border-divider px-4 py-4">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
        <span>{waitingWords(waiting.waitingSince.epochMilliseconds, now)}</span>
        <StandingBadges circle={circle} reply={reply} />
        <PersonLink
          handle={waiting.person.handle}
          search={search}
          className="ms-auto rounded-sm text-accent-700 dark:text-accent outline-none focus-ring hover:underline"
        >
          View history
        </PersonLink>
      </div>
      <AnsweredPost target={waiting.post} now={now} />
      {(waiting.stats.theirReplies30d > 0 || waiting.stats.yourReplies30d > 0) && <Reciprocity stats={waiting.stats} />}
      {waiting.suggestionId !== null && !suggestion && (AsyncResult.isInitial(open)
        ? (
          <Skeleton loading label="Loading draft">
            <div className="h-9 rounded-xl" />
          </Skeleton>
        )
        : AsyncResult.isFailure(open)
        ? <LoadProblem onRetry={retry}>Couldn’t load the draft.</LoadProblem>
        : null)}
      {suggestion && (
        <Collapsible className="rounded-xl border border-divider bg-bg-2">
          <CollapsibleTrigger className="mx-0 justify-between px-3 py-2 text-sm">Suggested reply</CollapsibleTrigger>
          <CollapsiblePanel>
            <SuggestionRowWithMoves suggestion={suggestion} account={account} timeZone={timeZone} density="compact" />
          </CollapsiblePanel>
        </Collapsible>
      )}
      <div className="flex flex-wrap items-center gap-1">
        {waiting.suggestionId === null && reply !== "never" && (
          <Button variant="secondary" size="xs" onClick={write}>Draft a reply</Button>
        )}
        <Button size="xs" variant="ghost" onClick={ask}>
          <SparklesIcon aria-hidden="true" />Ask
        </Button>
        <a
          href={postUrl(waiting.post.post.id)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "ghost", size: "xs" })}
        >
          <ExternalLinkIcon aria-hidden="true" />Open on X
        </a>
        <Button size="xs" variant="secondary" className="ms-auto" onClick={done}>
          <CheckIcon aria-hidden="true" />Done
        </Button>
      </div>
      {writing && <DraftReplyDialog accounts={accounts} preferred={account.id} target={waiting.post} onClose={close} />}
    </article>
  )
}

/**
 * Shows the conversations waiting for an answer from `account`, sorted or filtered by `search.order` (oldest first by
 * default). Each shows its draft when there is one, with Draft a reply, Ask, Open on X and Done. `onOrder` gets the
 * order picked in the select.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ReplyQueue(
  { account, search, onOrder }: {
    readonly onOrder: (order: typeof QUEUE[number]) => void
    readonly account: Account
    readonly search: PeopleSearch
  }
) {
  const waiting = useAtomValue(waitingAtom(account.id))
  const settings = useAtomValue(settingsAtom)
  const retry = useAtomRefresh(waitingAtom(account.id))
  const now = new Date(useNow(60000))
  const order = search.order ?? "Oldest first"

  if (AsyncResult.isFailure(waiting)) return <LoadProblem onRetry={retry}>Couldn’t load conversations.</LoadProblem>
  if (!AsyncResult.isSuccess(waiting)) {
    return (
      <Skeleton loading label="Loading conversations">
        <div className="grid gap-4 p-4">
          {[1, 2, 3].map((slot) => (
            <div key={slot} className="grid gap-3 py-2">
              <div className="h-5 w-36" />
              <div className="flex gap-3">
                <div className="size-10 rounded-full" />
                <div className="grid flex-1 gap-2">
                  <div className="h-5 w-40" />
                  <div className="h-10" />
                  <div className="h-5 w-2/3" />
                </div>
              </div>
              <div className="h-9 rounded-xl" />
              <div className="h-8 w-40" />
            </div>
          ))}
        </div>
      </Skeleton>
    )
  }

  const rows = replyQueue(waiting.value, order)
  const drafts = waiting.value.filter((row) => row.suggestionId !== null).length
  const timeZone = AsyncResult.isSuccess(settings) ? settings.value.timeZone : "UTC"

  return (
    <>
      {waiting.value.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider px-4 py-2 text-[13px] text-fg-muted">
          <span>{waiting.value.length} waiting, {drafts} with drafts</span>
          <ChoiceSelect
            label="Sort or filter conversations"
            value={order}
            choices={orders}
            onChange={onOrder}
          />
        </div>
      )}
      {rows.length === 0
        ? (
          <p className="px-4 py-8 text-center text-sm text-fg-muted">
            {waiting.value.length === 0
              ? "You’re caught up. No replies waiting."
              : "No conversations match this filter."}
          </p>
        )
        : rows.map((row) => (
          <Conversation
            key={row.person.id}
            waiting={row}
            account={account}
            now={now}
            search={search}
            timeZone={timeZone}
          />
        ))}
    </>
  )
}
