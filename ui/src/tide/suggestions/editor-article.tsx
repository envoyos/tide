import { useCallback, useMemo, useState } from "react"

import { DRAFT_LIMITS } from "@envoyos/tide-domain/suggestions/Draft"

import { AddButton, Field, ListField, TextField, useKeyedList } from "./editor-fields.tsx"
import { type FormProps, Frame, type ItemProps, type Of, optional, required } from "./editor-frame.tsx"

interface Section {
  readonly heading: string
  readonly text: string
}

const EMPTY_SECTION: Section = { heading: "", text: "" }

function ArticleSection({ item, index, total, least, onChange, onMove, onRemove }: ItemProps<Section>) {
  const heading = useCallback((value: string) => onChange(item.key, { ...item.value, heading: value }), [
    item,
    onChange
  ])
  const text = useCallback((value: string) => onChange(item.key, { ...item.value, text: value }), [item, onChange])
  const label = `Section ${index + 1}`
  return (
    <ListField
      label={label}
      name={`section ${index + 1}`}
      itemKey={item.key}
      index={index}
      total={total}
      least={least}
      onMove={onMove}
      onRemove={onRemove}
    >
      <TextField
        label={`${label} heading`}
        value={item.value.heading}
        onChange={heading}
        maxLength={DRAFT_LIMITS.heading}
        lines="one"
        optional
      />
      <TextField label={label} value={item.value.text} onChange={text} maxLength={DRAFT_LIMITS.body} />
    </ListField>
  )
}

/** An article's title and sections. */
export function ArticleForm({ draft, ...frame }: FormProps<Of<"article">>) {
  const [title, setTitle] = useState(draft.title)
  const [sections] = useState(() => draft.parts.map((part) => ({ heading: part.heading ?? "", text: part.text })))
  const list = useKeyedList(sections, DRAFT_LIMITS.articleParts.min, DRAFT_LIMITS.articleParts.max)
  const next = useMemo(() => {
    const kept = required(title)
    const parts = list.items.map(({ value }) => ({ ...optional("heading", value.heading), text: value.text.trim() }))
    return kept === null || parts.some((part) => part.text === "")
      ? null
      : { kind: "article" as const, title: kept, parts }
  }, [list.items, title])
  const { add } = list
  const addSection = useCallback(() => add(EMPTY_SECTION), [add])
  return (
    <Frame next={next} draft={draft} {...frame}>
      <Field label="Title" length={title.length} limit={DRAFT_LIMITS.title}>
        <TextField label="Title" value={title} onChange={setTitle} lines="one" />
      </Field>
      <ol className="flex flex-col gap-5">
        {list.items.map((item, index) => (
          <ArticleSection
            key={item.key}
            item={item}
            index={index}
            total={list.items.length}
            least={list.least}
            onChange={list.change}
            onMove={list.move}
            onRemove={list.remove}
          />
        ))}
      </ol>
      <AddButton label="Add section" disabled={list.full} onAdd={addSection} />
    </Frame>
  )
}
