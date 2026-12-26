import { useCallback, useMemo, useState } from "react"

import { DRAFT_LIMITS } from "@envoyos/tide-domain/suggestions/Draft"

import { AddButton, Field, ListField, TextField, useKeyedList } from "./editor-fields.tsx"
import { type FormProps, Frame, type ItemProps, type Of, optional, required } from "./editor-frame.tsx"

function Beat({ item, index, total, least, onChange, onMove, onRemove }: ItemProps<string>) {
  const change = useCallback((value: string) => onChange(item.key, value), [item.key, onChange])
  const label = `Beat ${index + 1}`
  return (
    <ListField
      label={label}
      name={`beat ${index + 1}`}
      itemKey={item.key}
      index={index}
      total={total}
      least={least}
      onMove={onMove}
      onRemove={onRemove}
    >
      <TextField label={label} value={item.value} onChange={change} maxLength={DRAFT_LIMITS.beat} lines="one" />
    </ListField>
  )
}

/** A video idea's hook, beats and length. */
export function VideoForm({ draft, ...frame }: FormProps<Of<"videoIdea">>) {
  const [hook, setHook] = useState(draft.hook)
  const [length, setLength] = useState(draft.length ?? "")
  const list = useKeyedList(draft.beats, DRAFT_LIMITS.beats.min, DRAFT_LIMITS.beats.max)
  const next = useMemo(() => {
    const kept = required(hook)
    const beats = list.items.map(({ value }) => value.trim())
    return kept === null || beats.some((beat) => beat === "")
      ? null
      : { kind: "videoIdea" as const, hook: kept, beats, ...optional("length", length) }
  }, [hook, length, list.items])
  const { add } = list
  const addBeat = useCallback(() => add(""), [add])
  return (
    <Frame next={next} draft={draft} {...frame}>
      <Field label="Hook" length={hook.length} limit={DRAFT_LIMITS.hook}>
        <TextField label="Hook" value={hook} onChange={setHook} lines="few" />
      </Field>
      <ol className="flex flex-col gap-3">
        {list.items.map((item, index) => (
          <Beat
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
      <AddButton label="Add beat" disabled={list.full} onAdd={addBeat} />
      <Field label="Length">
        <TextField
          label="Length"
          value={length}
          onChange={setLength}
          maxLength={DRAFT_LIMITS.length}
          lines="one"
          optional
        />
      </Field>
    </Frame>
  )
}
