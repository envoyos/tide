/**
 * Which world the tab shows, and starting it again or leaving it.
 * @stability unstable
 * @since 0.0.1
 */
import { Alert } from "@envoyos/tide-ui/alert"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { useCallback } from "react"

import { switchPreview } from "../../activation.ts"
import { type Scenario, type ScenarioId, SCENARIOS } from "../../world/cast.ts"
import { Act, Group, usePreview } from "../controls.tsx"

const reload = () => window.location.reload()

function ScenarioCard({ scenario, current }: Readonly<{ scenario: Scenario; current: boolean }>) {
  const choose = useCallback(() => switchPreview(scenario.id), [scenario.id])

  return (
    <button
      type="button"
      aria-pressed={current}
      onClick={choose}
      className={cn(
        "grid gap-0.5 rounded-md px-3 py-2.5 text-left transition-colors focus-ring",
        current ? "bg-accent-50 shadow-[inset_0_0_0_1px_var(--color-accent-300)]" : "shadow-hairline",
        "cursor-pointer",
        !current && "hover:bg-hover"
      )}
    >
      <span className="text-[13px] font-semibold">{scenario.label}</span>
      <span className="text-[12.5px] leading-snug text-fg-muted">
        {scenario.description}
      </span>
    </button>
  )
}

/**
 * Shows the scenarios to switch to, a warning when saved changes no longer apply, and the tab's reset, reload and leave
 * actions. Switching or leaving starts the tab fresh.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ScenarioSection() {
  const store = usePreview()
  const changes = store.actions.length
  const reset = useCallback(() => store.reset(), [store])
  const leave = useCallback((scenario: ScenarioId | null) => switchPreview(scenario), [])
  const { dropped } = store
  const count = dropped?.count ?? 0

  return (
    <>
      {dropped === null ? null : (
        <div className="px-4 pt-4">
          <Alert
            tone="warning"
            title={`${count} saved ${count === 1 ? "change no longer applies" : "changes no longer apply"}`}
          >
            <p>
              Preview left {count === 1 ? "it" : "them"}{" "}
              out, so the scenario may differ from what you saw. Reset changes to start it fresh.
            </p>
            <p className="mt-1 text-[12.5px] break-words">{dropped.reason}</p>
          </Alert>
        </div>
      )}
      <Group title="Scenario" hint="Each starts fresh. What you change is kept across reloads until you reset.">
        <div className="grid gap-1.5">
          {SCENARIOS.map((scenario) => (
            <ScenarioCard key={scenario.id} scenario={scenario} current={scenario.id === store.scenario} />
          ))}
        </div>
      </Group>
      <Group title="This tab" hint={`${changes} ${changes === 1 ? "change" : "changes"} on top of the scenario.`}>
        <div className="flex flex-wrap gap-2">
          <Act value={null} run={reset} disabled={changes === 0 && dropped === null}>Reset changes</Act>
          <Act value={null} run={reload}>Reload</Act>
          <Act value={null} run={leave} tone="danger-soft">Leave preview</Act>
        </div>
      </Group>
    </>
  )
}
