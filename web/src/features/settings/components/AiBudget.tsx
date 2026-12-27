/**
 * The AI budget section: today's and this month's spend against the application caps, and the way to manage them in
 * Console.
 * @stability unstable
 * @since 0.0.1
 */
import type { ModelsStatus } from "@envoyos/tide-domain/api/ModelsApi"
import { CalendarDaysIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar } from "@envoyos/tide-ui/tide/settings/usage-bar"
import { useMemo } from "react"

import { budgetsUrl } from "../../../lib/api/origins.ts"
import { dollars, spendWords } from "../model/ai.ts"

const MONTH = <CalendarDaysIcon />

function Spent({ label, spent, cap, colour }: {
  readonly label: string
  readonly spent: number
  readonly cap: number | null
  readonly colour: string
}) {
  const parts = useMemo(() => [{ key: label, label, value: spent, colour }], [colour, label, spent])
  if (cap === null || cap === 0) return null

  return <UsageBar parts={parts} limit={cap} format={dollars} label={label} className="py-3.5" />
}

/**
 * Shows the day's and the month's spend against their caps, with a bar only for a period that has a cap. Links to
 * Console's budgets in a new tab.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AiBudget({ status }: { readonly status: ModelsStatus }) {
  return (
    <SettingsSection title="Budget" description={spendWords(status)}>
      <Spent
        label="Spent today"
        spent={status.day.spentMicros}
        cap={status.day.capMicros}
        colour="var(--color-chart-1)"
      />
      <Spent
        label="Spent this month"
        spent={status.month.spentMicros}
        cap={status.month.capMicros}
        colour="var(--color-chart-2)"
      />
      <SettingsRow
        icon={MONTH}
        title="Application limits"
        stack
        description="Daily limits reset at 00:00 UTC. Monthly limits reset on the first day of each month at 00:00 UTC."
      >
        <a className="shrink-0 text-sm font-medium hover:underline" href={budgetsUrl} target="_blank" rel="noreferrer">
          Manage budgets ↗
        </a>
      </SettingsRow>
    </SettingsSection>
  )
}
