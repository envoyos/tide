// What the form of every kind of draft shares: its box, the props it takes and how its texts are read.
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef } from "react"

import type { MediaId } from "@envoyos/tide-domain/Ids"
import { Draft, sameDraft } from "@envoyos/tide-domain/suggestions/Draft"
import * as Schema from "effect/Schema"

import { Button } from "../../button.tsx"
import { cn } from "../../lib/cn.ts"
import { EditorKeys, type Keyed } from "./editor-fields.tsx"
import type { EditorImages } from "./editor-images.tsx"
import { type Submit, SubmitProblem, useSubmit } from "./feedback-submit.tsx"

const isDraft = Schema.is(Draft)

export type Of<K extends Draft["kind"]> = Extract<Draft, { readonly kind: K }>

/** A draft's images, left out when there are none. */
export const withImages = (media: ReadonlyArray<MediaId> | undefined): { readonly media?: ReadonlyArray<MediaId> } =>
  media === undefined || media.length === 0 ? {} : { media }

/** A required text, trimmed; `null` when empty. */
export const required = (value: string): string | null => value.trim() === "" ? null : value.trim()
/** An optional text, trimmed: the key and its value, or nothing when empty. */
export const optional = <K extends string>(key: K, value: string): { [P in K]?: string } =>
  (value.trim() === "" ? {} : { [key]: value.trim() }) as { [P in K]?: string }

interface FrameProps {
  /** The draft the fields make; `null` while a required field is empty. */
  readonly next: Draft | null
  readonly draft: Draft
  readonly onSave: Submit<Draft>
  readonly onCancel: () => void
  readonly children: ReactNode
  readonly counter?: ReactNode
}

/** The fields' box: Esc cancels and ⌘↩ saves from any field; Save waits for a change that decodes as a `Draft`. */
export function Frame({ next, draft, onSave, onCancel, children, counter }: FrameProps) {
  const box = useRef<HTMLFieldSetElement>(null)
  // The caller closes the editor once a save is done.
  const { submitting: saving, failed, submit } = useSubmit(onSave)
  // The server decodes the same schema: a draft it would refuse never saves
  const ready = !saving && next !== null && isDraft(next) && !sameDraft(next, draft)

  // The first field takes focus as the editor opens, so typing starts at once.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("input, textarea")?.focus()
  }, [])

  const save = useCallback(() => {
    if (ready) void submit(next)
  }, [next, ready, submit])
  const keys = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      return
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      save()
    }
  }, [onCancel, save])

  return (
    <EditorKeys value={keys}>
      <fieldset ref={box} disabled={saving} className={cn("flex min-w-0 flex-col", counter ? "gap-2" : "gap-4")}>
        <legend className="sr-only">Edit the draft</legend>
        {children}
        <SubmitProblem failed={failed} />
        <div className="flex flex-wrap items-center gap-2">
          {counter ?
            <div className="me-auto">{counter}</div> :
            (
              <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-fg-subtle">
                Your agent sees what you change. <span className="pointer-coarse:hidden">⌘↩ saves, Esc cancels.</span>
              </p>
            )}
          <div className="ms-auto flex gap-2">
            <Button variant="ghost" shape="pill" size="sm" onClick={onCancel}>Cancel</Button>
            <Button variant="primary" shape="pill" size="sm" loading={saving} disabled={!ready} onClick={save}>
              Save
            </Button>
          </div>
        </div>
      </fieldset>
    </EditorKeys>
  )
}

export type FormProps<D extends Draft> = Omit<FrameProps, "next" | "children" | "draft"> & {
  readonly draft: D
  readonly limit: number
}

/** A form for a kind that holds images. */
export type WithImages = { readonly images?: EditorImages | undefined }

/** What a list item needs from its list: where it sits and how to change, move or remove it by its key. */
export interface ItemProps<A> {
  readonly item: Keyed<A>
  readonly index: number
  readonly total: number
  readonly least: number
  readonly onChange: (key: number, value: A) => void
  readonly onMove: (key: number, by: -1 | 1) => void
  readonly onRemove: (key: number) => void
}
