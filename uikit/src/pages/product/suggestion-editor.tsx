import { useCallback, useState } from "react"

import { MediaId } from "@envoyos/tide-domain/Ids"
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import { POST_LIMIT } from "@envoyos/tide-domain/text/PostLength"
import { Button } from "@envoyos/tide-ui/button"
import type { EditorImages } from "@envoyos/tide-ui/tide/suggestions/editor-images"
import { editsInline, SuggestionEditor } from "@envoyos/tide-ui/tide/suggestions/suggestion-editor"
import { toast } from "@envoyos/tide-ui/toast"
import * as Effect from "effect/Effect"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { scene } from "../../docs/samples/pictures.ts"
import { KINDS, THREAD_25 } from "../../docs/samples/suggestion-states.ts"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Suggestion editor",
  group: "Suggestions",
  order: 3,
  lead:
    "The user's own version of a suggestion, with the fields of its kind. Short kinds edit in the row, long ones in a dialog.",
  uses: ["@ui-sdk/react/textarea", "@ui-sdk/react/input", "@ui-sdk/react/dialog"]
}

const KIND_OPTIONS = KINDS.map(([kind, label]) => [kind, label] as const)
const PRESENTATION_OPTIONS = [["kind", "By kind"], ["inline", "In place"], ["dialog", "Dialog"]] as const

const OVER: Draft = {
  kind: "post",
  text:
    "Typed errors aren't about catching more bugs. They're about reading a function and knowing what can go wrong before you call it, which matters more the bigger the codebase gets and the more people touch it every week."
}

const WITH_IMAGE: Draft = {
  kind: "post",
  text: "Retries per deploy, before and after typed errors.",
  media: [MediaId.make("media_01m9d3xr80f8dr5gymwqvafe69")]
}

// The last 12 characters of a TypeID are free, so a random tail never collides with the sample image's id.
const TYPEID_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz"
const exampleMediaId = () => {
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => TYPEID_ALPHABET[byte % 32]).join("")
  return MediaId.make(`media_01m9d3xr80f8dr${tail}`)
}

// Links made for uploaded files, freed when the image is removed.
const objectUrls = new Map<MediaId, string>()

// An example upload: the file shows from the browser, in five steps of progress; nothing leaves the page.
const EXAMPLE_IMAGES: EditorImages = {
  known: [{ id: MediaId.make("media_01m9d3xr80f8dr5gymwqvafe69"), url: scene("1015", 1200, 800) }],
  upload: () => (file, onProgress) =>
    Effect.gen(function*() {
      for (let step = 1; step <= 5; step++) {
        yield* Effect.sleep("200 millis")
        onProgress(step / 5)
      }
      const id = exampleMediaId()
      const url = URL.createObjectURL(file)
      objectUrls.set(id, url)
      return { id, url }
    }),
  remove: (id) => {
    const url = objectUrls.get(id)
    if (url === undefined) return
    URL.revokeObjectURL(url)
    objectUrls.delete(id)
  }
}

const saved = () => {
  toast.success({ title: "Your version is saved" })
  return true
}
const cancelled = () => toast({ title: "Cancelled" })

function Kinds() {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("reply")
  const [choice, setChoice] = useState<"kind" | "inline" | "dialog">("kind")
  const [open, setOpen] = useState(false)
  const entry = KINDS.find(([value]) => value === kind)?.[2]
  const pickKind = useCallback((next: typeof kind) => {
    setKind(next)
    setOpen(false)
  }, [])
  const pickPresentation = useCallback((next: typeof choice) => {
    setChoice(next)
    setOpen(false)
  }, [])
  const show = useCallback(() => setOpen(true), [])
  const hide = useCallback(() => {
    setOpen(false)
    cancelled()
  }, [])
  const save = useCallback(() => {
    setOpen(false)
    return saved()
  }, [])
  if (entry === undefined) return null
  const presentation = choice === "kind" ? (editsInline(kind) ? "inline" : "dialog") : choice
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-4">
      <DemoBar>
        <ChoiceBar label="Kind" options={KIND_OPTIONS} value={kind} onChange={pickKind} />
      </DemoBar>
      <ChoiceBar label="Presentation" options={PRESENTATION_OPTIONS} value={choice} onChange={pickPresentation} />
      {presentation === "inline" ?
        (
          <SuggestionEditor
            key={`${kind}-inline`}
            kind={kind}
            draft={entry.draft}
            limit={POST_LIMIT}
            onSave={saved}
            onCancel={cancelled}
          />
        ) :
        (
          <>
            <Button variant="secondary" onClick={show} className="self-center">Open the editor</Button>
            {open ?
              (
                <SuggestionEditor
                  kind={kind}
                  draft={entry.draft}
                  limit={POST_LIMIT}
                  presentation="dialog"
                  onSave={save}
                  onCancel={hide}
                />
              ) :
              null}
          </>
        )}
    </div>
  )
}

function LongThread() {
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  const hide = useCallback(() => setOpen(false), [])
  const save = useCallback(() => {
    setOpen(false)
    return saved()
  }, [])
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-4">
      <DemoBar />
      <Button variant="secondary" onClick={show} className="self-center">Edit a thread of 25 posts</Button>
      {open ?
        (
          <SuggestionEditor
            kind="thread"
            draft={THREAD_25.draft}
            limit={POST_LIMIT}
            presentation="dialog"
            onSave={save}
            onCancel={hide}
          />
        ) :
        null}
    </div>
  )
}

export default function SuggestionEditorPage() {
  return (
    <>
      <Section
        title="Every kind"
        lead="Pick a kind: the editor takes the fields that kind has, in place or in a dialog."
      >
        <Preview height="xl">
          <Kinds />
        </Preview>
        <Note>
          A reply has its angle and an optional ready reply. A post or quote has one field, counted as X counts it (a
          link as 23) against the account's limit. A thread edits every post: add, remove and reorder them. An article
          edits its title and sections, a video idea its hook and beats, and a visual its brief and caption.
        </Note>
        <Note>
          Save is off while nothing changed or a field is empty. Esc cancels and ⌘↩ saves. In Suggestions, E opens a
          reply, mention reply, quote or post in the row. The others open in a dialog, or a sheet on phones.
        </Note>
      </Section>

      <Section title="A thread at 25 posts" lead="X's most: adding stops, and the list scrolls inside the dialog.">
        <Preview height="md">
          <LongThread />
        </Preview>
      </Section>

      <Section
        title="With images"
        lead="A post, quote, visual or a thread's post takes up to four images: picked, dropped or pasted."
      >
        <Preview height="md">
          <div className="w-full max-w-[560px]">
            <SuggestionEditor
              kind="post"
              draft={WITH_IMAGE}
              limit={POST_LIMIT}
              images={EXAMPLE_IMAGES}
              onSave={saved}
              onCancel={cancelled}
            />
          </div>
        </Preview>
        <Note>
          Each image uploads with its progress under it and joins the saved draft once it arrives. A failed one can be
          tried again or removed. Removing one still uploading stops it, and removing a saved one deletes it. A file
          over X's limit (5 MB, or 15 MB for a GIF) is refused before it is sent. Example: these uploads stay in the
          page.
        </Note>
      </Section>

      <Section title="Over the limit" lead="Over 280 without Premium: the count turns red and says by how much.">
        <Preview height="md">
          <div className="w-full max-w-[560px]">
            <SuggestionEditor kind="post" draft={OVER} limit={POST_LIMIT} onSave={saved} onCancel={cancelled} />
          </div>
        </Preview>
        <Note>Saving is still allowed: an account with Premium can post it whole, and tide may not know yet.</Note>
      </Section>
    </>
  )
}
