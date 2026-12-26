import { useCallback, useMemo } from "react"

import type { MediaId } from "@envoyos/tide-domain/Ids"
import { DRAFT_LIMITS } from "@envoyos/tide-domain/suggestions/Draft"
import { postLength, PREMIUM_POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"

import { AddButton, ListField, TextField, useKeyedList } from "./editor-fields.tsx"
import { type FormProps, Frame, type ItemProps, type Of, type WithImages, withImages } from "./editor-frame.tsx"
import { ImagesField } from "./editor-images.tsx"

type ThreadPart = Of<"thread">["parts"][number]

function ThreadPost(
  { item, index, total, least, limit, saved, images, onChange, onMove, onRemove }:
    & ItemProps<ThreadPart>
    & WithImages
    & {
      readonly limit: number
      /**
       * How many posts the saved thread has: an upload lands on the same post there, else on its last. Keys are the
       * saved positions, so a moved post keeps its own.
       */
      readonly saved: number
    }
) {
  const change = useCallback((text: string) => onChange(item.key, { ...item.value, text }), [item, onChange])
  const changeMedia = useCallback((media: ReadonlyArray<MediaId>) => {
    const { media: _, ...rest } = item.value
    onChange(item.key, { ...rest, ...withImages(media) })
  }, [item, onChange])
  const label = `Post ${index + 1} of ${total}`
  return (
    <ListField
      label={label}
      name={`post ${index + 1}`}
      itemKey={item.key}
      index={index}
      total={total}
      least={least}
      length={postLength(item.value.text)}
      limit={limit}
      onMove={onMove}
      onRemove={onRemove}
    >
      <TextField label={label} value={item.value.text} onChange={change} maxLength={PREMIUM_POST_LIMIT} lines="few" />
      {images === undefined ? null : (
        <ImagesField
          media={item.value.media}
          images={images}
          part={item.key < saved ? item.key : saved - 1}
          onChange={changeMedia}
        />
      )}
    </ListField>
  )
}

const EMPTY_PART: ThreadPart = { text: "" }

/** A thread's posts, each with its images. */
export function ThreadForm({ draft, limit, images, ...frame }: FormProps<Of<"thread">> & WithImages) {
  const list = useKeyedList(draft.parts, DRAFT_LIMITS.threadParts.min, DRAFT_LIMITS.threadParts.max)
  const next = useMemo(() => {
    // Each part keeps its media as it moves.
    const parts = list.items.map(({ value }) => ({ ...value, text: value.text.trim() }))
    return parts.some((part) => part.text === "") ? null : { kind: "thread" as const, parts }
  }, [list.items])
  const { add } = list
  const addPart = useCallback(() => add(EMPTY_PART), [add])
  return (
    <Frame next={next} draft={draft} {...frame}>
      <ol className="flex flex-col gap-4">
        {list.items.map((item, index) => (
          <ThreadPost
            key={item.key}
            item={item}
            index={index}
            total={list.items.length}
            least={list.least}
            limit={limit}
            saved={draft.parts.length}
            images={images}
            onChange={list.change}
            onMove={list.move}
            onRemove={list.remove}
          />
        ))}
      </ol>
      <AddButton label="Add post" disabled={list.full} onAdd={addPart} />
    </Frame>
  )
}
