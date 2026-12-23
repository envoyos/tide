import { Radio, RadioGroup } from "@envoyos/tide-ui/radio-group"

const STATES = [
  { caption: "off", label: "Daily digest" },
  { caption: "on", label: "Weekly digest", value: "on" },
  { caption: "disabled", label: "SMS alerts", disabled: true },
  { caption: "disabled on", label: "Security alerts", value: "on", disabled: true }
] as const

export default function States() {
  return (
    <>
      {STATES.map((state) => (
        <div key={state.caption} className="flex flex-col items-center gap-3">
          <div className="flex min-h-12 items-center justify-center">
            <RadioGroup
              defaultValue={"value" in state ? state.value : null}
              disabled={"disabled" in state}
              aria-label={state.label}
            >
              <Radio value="on" aria-label={state.label} />
            </RadioGroup>
          </div>
          <span className="font-mono text-[11px] text-fg-subtle">{state.caption}</span>
        </div>
      ))}
    </>
  )
}
