import { useMemo, useState } from "react"

import { DRAFT_LIMITS } from "@envoyos/tide-domain/suggestions/Draft"
import { postLength, PREMIUM_POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"

import { Field, TextField } from "./editor-fields.tsx"
import { type FormProps, Frame, type Of, optional, required, type WithImages, withImages } from "./editor-frame.tsx"
import { ImagesField } from "./editor-images.tsx"

/** A visual's brief, caption and images. */
export function VisualForm({ draft, limit, images, ...frame }: FormProps<Of<"visual">> & WithImages) {
  const [brief, setBrief] = useState(draft.brief)
  const [caption, setCaption] = useState(draft.caption ?? "")
  const [media, setMedia] = useState(draft.media)
  const next = useMemo(() => {
    const kept = required(brief)
    return kept === null ? null : {
      kind: "visual" as const,
      brief: kept,
      ...optional("caption", caption),
      ...withImages(media)
    }
  }, [brief, caption, media])
  return (
    <Frame next={next} draft={draft} {...frame}>
      <Field label="Image to make">
        <TextField label="Image to make" value={brief} onChange={setBrief} maxLength={DRAFT_LIMITS.brief} />
      </Field>
      <Field label="Caption" length={postLength(caption)} limit={limit}>
        <TextField
          label="Caption"
          value={caption}
          onChange={setCaption}
          maxLength={PREMIUM_POST_LIMIT}
          lines="few"
          optional
        />
      </Field>
      {images === undefined ? null : <ImagesField media={media} images={images} part={0} onChange={setMedia} />}
    </Frame>
  )
}
