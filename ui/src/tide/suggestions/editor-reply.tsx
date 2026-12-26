import { useCallback, useMemo, useState } from "react"

import { DRAFT_LIMITS } from "@envoyos/tide-domain/suggestions/Draft"
import { postLength, PREMIUM_POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"

import { Count, Field, TextField } from "./editor-fields.tsx"
import { type FormProps, Frame, type Of, optional, required } from "./editor-frame.tsx"

/** A reply's angle, and the ready reply when there is one. */
export function ReplyForm({ draft, limit, ...frame }: FormProps<Of<"reply"> | Of<"mentionReply">>) {
  const [showReply, setShowReply] = useState(draft.text !== undefined)
  const reveal = useCallback(() => setShowReply(true), [])
  const [angle, setAngle] = useState(draft.angle)
  const [text, setText] = useState(draft.text ?? "")
  const next = useMemo(() => {
    const kept = required(angle)
    return kept === null ? null : { kind: draft.kind, angle: kept, ...optional("text", text) }
  }, [angle, draft.kind, text])
  // Counted as the schema counts it: an idea past its limit stays as typed, says how far over, and can't save.
  const counter = useMemo(() => <Count length={angle.length} limit={DRAFT_LIMITS.angle} />, [angle])
  return (
    <Frame next={next} draft={draft} counter={counter} {...frame}>
      <TextField label="Reply idea" value={angle} onChange={setAngle} lines="inline" />
      {showReply ?
        (
          <Field label="Ready reply" length={postLength(text)} limit={limit}>
            <TextField
              focusOnMount={draft.text === undefined}
              label="Ready reply"
              value={text}
              onChange={setText}
              maxLength={PREMIUM_POST_LIMIT}
              lines="inline"
            />
          </Field>
        ) :
        (
          <button
            type="button"
            onClick={reveal}
            className="w-fit rounded-sm text-[13px] font-medium text-accent-700 outline-none focus-ring hover:underline"
          >
            Add a ready reply
          </button>
        )}
    </Frame>
  )
}
