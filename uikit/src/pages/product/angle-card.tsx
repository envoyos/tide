import { useCallback, useState } from "react"

import type { Angle } from "@envoyos/tide-domain/ask/Angles"
import { AngleCard } from "@envoyos/tide-ui/tide/ask/angle-card"
import { toast } from "@envoyos/tide-ui/toast"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { PERSONAL_REF } from "../../docs/samples/accounts.ts"
import { ANGLES, EDITS } from "../../docs/samples/ask.ts"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Angle card",
  group: "Suggestions",
  order: 10,
  lead: "One way to answer a post, as Ask shows it: the draft as it will look on X, why it works, and Use, Keep, Edit.",
  uses: []
}

const KIND_OPTIONS = [["reply", "Reply"], ["quote", "Quote"], ["post", "Post"], ["thread", "Thread"]] as const
const STATE_OPTIONS = [
  ["fresh", "New"],
  ["busy", "Keeping"],
  ["kept", "Kept"],
  ["edited", "With your edit"],
  ["unkeepable", "Can't keep"]
] as const

type State = (typeof STATE_OPTIONS)[number][0]

// The app's words when the post it answers was never captured, so the angle can't become a suggestion.
const NOT_KEPT = "Keep needs the post captured: open it in X while the extension runs. Use copies the words."

const used = (angle: Angle) => toast.success({ title: "Kept, and X opens with it", description: angle.why })
const copied = () => toast.success({ title: "Copied", description: "Paste it under their post on X." })
const edit = () => toast.success({ title: "The editor opens here" })

function Kinds() {
  const [kind, setKind] = useState<Angle["kind"]>("reply")
  const [state, setState] = useState<State>("fresh")
  const keep = useCallback(() => setState("kept"), [])
  return (
    <div className="flex w-full max-w-[520px] flex-col gap-3">
      <DemoBar>
        <ChoiceBar label="Kind" options={KIND_OPTIONS} value={kind} onChange={setKind} />
      </DemoBar>
      <ChoiceBar label="State" options={STATE_OPTIONS} value={state} onChange={setState} />
      <AngleCard
        key={`${kind}-${state}`}
        angle={ANGLES[kind]}
        account={PERSONAL_REF}
        onUse={state === "unkeepable" ? copied : used}
        {...(state === "unkeepable" ? { keepNote: NOT_KEPT } : { onKeep: keep })}
        onEdit={edit}
        kept={state === "kept" || state === "edited"}
        edited={state === "edited" ? EDITS[kind] : null}
        busy={state === "busy"}
      />
    </div>
  )
}

export default function AngleCardPage() {
  return (
    <Section
      title="Each kind"
      lead="Pick a kind and a state. Keep turns the card to Kept in place. Keeping disables the buttons while the angle saves."
    >
      <Preview height="xl">
        <Kinds />
      </Preview>
      <Note>
        A reply reads as the post it will be, by the account that posts it. Use keeps the angle and opens X with its
        text in a new tab. Keep keeps it for later. Edit opens the suggestion editor and keeps your version, shown first
        with a switch to the original. Nothing here posts.
      </Note>
      <Note>
        When the post it answers was never captured, there is no Keep, and a line says why. Use then copies the words to
        paste under the post on X. If you already have a reply to the post, keeping fails with "You already have a reply
        to this post" and a link to Suggestions.
      </Note>
    </Section>
  )
}
