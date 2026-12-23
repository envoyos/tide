import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import defaultExample from "../../examples/otp-input/Default.tsx?example"
import groups from "../../examples/otp-input/Groups.tsx?example"
import invalidAndDisabled from "../../examples/otp-input/InvalidAndDisabled.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "OTP input",
  group: "Forms",
  order: 8,
  lead: "One slot per digit of a verification code.",
  uses: ["@ui-sdk/react/otp-input", "web-haptics", "torph"]
}

const PROPS = [
  {
    name: "groups",
    type: "readonly number[]",
    default: "[3, 3]",
    description: "Slots per group, split by a dash."
  },
  { name: "value / defaultValue", type: "string", description: "The code." },
  {
    name: "onValueCommit",
    type: "(value, details) => void",
    description: "Runs once every slot is filled. Verify here."
  },
  {
    name: "pattern",
    type: "\"digits\" | \"letters\" | \"alphanumeric\" | RegExp",
    default: "\"digits\"",
    description: "What it accepts."
  },
  {
    name: "inputMode",
    type: "\"numeric\" | \"text\" | …",
    default: "\"numeric\"",
    description: "The keyboard phones show. Set \"text\" for a letters or alphanumeric pattern."
  },
  { name: "aria-invalid", type: "boolean", description: "Tints every slot red." }
] as const

export default function OTPInputPage() {
  return (
    <>
      <Section title="Default">
        <Preview example={defaultExample} />
      </Section>

      <Section title="Groups">
        <Preview example={groups} />
      </Section>

      <Section title="Invalid and disabled">
        <Preview example={invalidAndDisabled} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
