import { AiSettingsDemo } from "../../docs/ai-settings.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import cardAndRows from "../../examples/settings/CardAndRows.tsx?example"
import copyFields from "../../examples/settings/CopyFields.tsx?example"
import usage from "../../examples/settings/Usage.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Settings",
  group: "Settings",
  order: 1,
  lead:
    "A card per subject (its title and one line, an action level with the title) and a row per setting, with what it offers on the right.",
  uses: ["motion", "usehooks-ts", "skullet"]
}

export default function SettingsPage() {
  return (
    <>
      <Section
        title="Card and rows"
        lead="Settings, Devices: loading draws the rows' own shapes, an error says what didn't load with a retry, and empty says there is nothing yet."
      >
        <Preview example={cardAndRows} height="xl" />
        <Note>
          A small control, like a switch or a menu, stays beside the words on a phone. For a wide one, like a field or
          two buttons, pass `stack` and it drops under them.
        </Note>
      </Section>
      <Section
        title="Copy field"
        lead="A value to paste elsewhere: a token shown once, or a config kept as written. The icon turns to a check once copied."
      >
        <Preview example={copyFields} height="lg" />
      </Section>
      <Section
        title="AI rows"
        lead="Settings, AI: Enable AI with the Drafting and Classification roles set up in Console, the budget, a switch per job grouped by when it stops, and spend by day."
      >
        <Preview height="xl">
          <AiSettingsDemo />
        </Preview>
        <Note>
          Not set up, the card says how to set AI up in Console and the switches wait; you can still capture posts and
          edit drafts. Paused in Console, nothing runs. As spend nears the day's cap, background jobs stop first and
          what you ask for stops last; each job says its state in words.
        </Note>
      </Section>
      <Section
        title="Usage bar"
        lead="A limit and what fills it, each part in its color with a legend. From 80% the bar turns amber and from 100% red, and the share says so in words."
      >
        <Preview example={usage} height="md" />
      </Section>
    </>
  )
}
