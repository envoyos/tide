import { useAtom, useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { OverlayAccount } from "@envoyos/tide-domain/overlay/Overlay"
import { Button } from "@envoyos/tide-ui/button"
import { ArrowUpIcon } from "@envoyos/tide-ui/icons"
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AngleChoice } from "./AngleChoice.tsx"
import { answerAtom, historyAtom, NEW_TALK, talkAtom } from "./Asking.ts"
import { problemOf } from "./Problem.ts"

export function Conversation({ postId, account }: {
  readonly postId: XPostId
  readonly account: OverlayAccount
}) {
  const subject = useMemo(() => ({ account: account.id, postId }), [account.id, postId])
  const history = useAtomValue(historyAtom(subject))
  const reload = useAtomRefresh(historyAtom(subject))
  const [talk, setTalk] = useAtom(talkAtom(subject))
  const [answer, run] = useAtom(answerAtom(subject))
  const [withoutHistory, setWithoutHistory] = useState(false)
  const [message, setMessage] = useState("")
  const list = useRef<HTMLDivElement>(null)

  const { conversationId, turns } = talk
  const post = Option.getOrNull(AsyncResult.value(history))?.post ?? null
  const historyProblem = withoutHistory ? null : problemOf(history)
  const busy = answer.waiting
  const problem = !busy && AsyncResult.isInterrupted(answer)
    ? "tide stopped answering when you closed this."
    : problemOf(answer)

  useEffect(() => {
    if ((turns.length || problem) && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [turns, problem])

  const send = useCallback((question: string) => {
    if (!question.trim() || busy || isPrivatePage(location.pathname)) return
    setMessage("")
    run(question.trim())
  }, [busy, run])
  const submit = useCallback((event: FormEvent) => {
    event.preventDefault()
    send(message)
  }, [message, send])
  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => setMessage(event.target.value), [])
  const suggest = useCallback(() => send("Suggest two ways to answer this post."), [send])
  const shorter = useCallback(() => send("Shorter"), [send])
  const spicier = useCallback(() => send("Spicier"), [send])
  if (history.waiting) return <p role="status" className="p-4 text-sm text-fg-muted">Loading conversation…</p>
  if (historyProblem !== null) {
    return (
      <div role="alert" className="grid justify-items-start gap-3 p-4">
        <p>{historyProblem}</p>
        <Button size="sm" onClick={reload}>Retry</Button>
        <Button size="sm" variant="ghost" onClick={() => setWithoutHistory(true)}>Start a new chat</Button>
      </div>
    )
  }
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3 text-sm">
        <div className="min-w-0 grow border-l-2 border-border pl-3">
          {post?.handle && <p className="font-medium">@{post.handle}</p>}
          <p className="line-clamp-2 text-fg-muted [overflow-wrap:anywhere]">
            {post ? post.text || "Media post" : "This post isn't in tide yet."}
          </p>
        </div>
        {turns.length > 0 && (
          <Button
            size="xs"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setTalk(NEW_TALK)
              run(Atom.Reset)
              setMessage("")
            }}
          >
            New chat
          </Button>
        )}
      </div>
      <div ref={list} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3">
        {!turns.length && (
          <div className="my-auto flex flex-col items-center gap-3 text-center">
            <p className="font-medium">What would you like to say?</p>
            <Button size="sm" variant="outline" onClick={suggest}>Suggest two replies</Button>
          </div>
        )}
        {turns.map((turn) => (
          <div key={turn.id} className="flex shrink-0 flex-col gap-3 [overflow-wrap:anywhere]">
            <p className="ml-8 self-end rounded-2xl bg-bg-3 px-3 py-2">{turn.question}</p>
            <p className="whitespace-pre-wrap">{turn.text}</p>
            {conversationId &&
              turn.angles.map((angle) => (
                <AngleChoice
                  key={angle.id}
                  angle={angle}
                  postId={postId}
                  account={account}
                  conversationId={conversationId}
                />
              ))}
          </div>
        ))}
        {busy && <output className="text-fg-muted">Answering…</output>}
        {problem !== null && (
          <div role="alert" className="rounded-xl border border-border bg-field p-3">
            <p className="text-danger-fg">{problem}</p>
            <button
              type="button"
              className="mt-2 font-medium hover:underline focus-ring"
              onClick={() => {
                setMessage(turns.at(-1)?.question ?? "")
                run(Atom.Reset)
              }}
            >
              Edit question
            </button>
          </div>
        )}
      </div>
      <form className="flex shrink-0 flex-col gap-2 border-t border-border p-3" onSubmit={submit}>
        {problem === null && !busy && turns.some((turn) => turn.text || turn.angles.length) && (
          <div className="flex gap-2">
            <Button type="button" size="xs" variant="secondary" onClick={shorter}>Shorter</Button>
            <Button type="button" size="xs" variant="secondary" onClick={spicier}>Spicier</Button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            className="min-w-0 grow rounded-xl bg-field px-3 text-base"
            aria-label="Ask about this post"
            placeholder="Ask about this post"
            value={message}
            maxLength={4000}
            onChange={change}
          />
          <Button type="submit" size="icon-sm" disabled={busy || !message.trim()} aria-label="Send">
            <ArrowUpIcon />
          </Button>
        </div>
      </form>
    </>
  )
}
