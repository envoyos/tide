import { useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { SendIcon } from "@envoyos/tide-ui/icons"
import { Kbd } from "@envoyos/tide-ui/kbd"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { formatShortcut } from "@ui-sdk/core/shortcuts"

import { avatar, type Member, teamMember } from "../../docs/samples/team.ts"

interface Comment {
  readonly id: number
  readonly author: Member
  readonly text: string
  readonly when: string
}

const SUBMIT = "mod+enter"
const ME = teamMember("gabe_stone")

const FIRST_COMMENTS: ReadonlyArray<Comment> = [
  {
    id: 1,
    author: teamMember("leah_moreno"),
    text: "Can we ship the new pricing page behind a flag first?",
    when: "2h ago"
  },
  { id: 2, author: teamMember("elias_brandt"), text: "Yes, the flag is ready in staging.", when: "1h ago" }
]

export default function SubmitShortcut() {
  const [comments, setComments] = useState<ReadonlyArray<Comment>>(FIRST_COMMENTS)
  const [draft, setDraft] = useState("")
  const change = useCallback((value: string) => setDraft(value), [])
  const post = useCallback(() => {
    const text = draft.trim()
    if (text === "") {
      return
    }
    setComments((current) => [...current, { id: current.length + 1, author: ME, text, when: "Just now" }])
    setDraft("")
  }, [draft])
  const empty = draft.trim() === ""
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {comments.map((comment) => (
          <li key={comment.id} className="flex gap-3">
            <Avatar name={comment.author.name} src={avatar(comment.author.username)} size="sm" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm">
                <span className="font-semibold text-fg">{comment.author.name}</span>{" "}
                <span className="text-fg-subtle">{comment.when}</span>
              </p>
              <p className="text-[15px] leading-[22px] text-pretty whitespace-pre-line text-fg">{comment.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <Textarea
        value={draft}
        onValueChange={change}
        onSubmit={post}
        submitShortcut={SUBMIT}
        placeholder="Write a comment"
        aria-label="Comment"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[13px] text-fg-subtle">
          {/* "mod" is Command on Apple platforms and Control elsewhere, so the cap shows the keys this platform binds. */}
          <Kbd size="sm">{formatShortcut(SUBMIT)}</Kbd>
          to post
        </span>
        <Button disabled={empty} onClick={post}>
          <SendIcon aria-hidden="true" />
          Comment
        </Button>
      </div>
    </div>
  )
}
