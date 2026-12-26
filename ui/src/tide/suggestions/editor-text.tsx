import { useMemo, useState } from "react"

import { postLength, PREMIUM_POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"

import { Count, TextField } from "./editor-fields.tsx"
import { type FormProps, Frame, type Of, required, type WithImages, withImages } from "./editor-frame.tsx"
import { ImagesField } from "./editor-images.tsx"

/** A post's or a quote's text and images. */
export function TextForm({ draft, limit, images, ...frame }: FormProps<Of<"post"> | Of<"quote">> & WithImages) {
  const [text, setText] = useState(draft.text)
  const [media, setMedia] = useState(draft.media)
  const next = useMemo(() => {
    const kept = required(text)
    if (kept === null) return null
    return draft.kind === "post" ? { kind: "post" as const, text: kept, ...withImages(media) } : {
      kind: "quote" as const,
      text: kept,
      ...withImages(media)
    }
  }, [draft.kind, media, text])
  const label = draft.kind === "quote" ? "Your take" : "Post"
  const counter = useMemo(() => <Count length={postLength(text)} limit={limit} />, [text, limit])
  return (
    <Frame next={next} draft={draft} counter={counter} {...frame}>
      <TextField
        label={label}
        value={text}
        onChange={setText}
        lines="inline"
        maxLength={PREMIUM_POST_LIMIT}
      />
      {images === undefined ? null : <ImagesField media={media} images={images} part={0} onChange={setMedia} />}
    </Frame>
  )
}
