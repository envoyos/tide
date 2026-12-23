import { useCallback, useMemo, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar, type UsagePart } from "@envoyos/tide-ui/tide/settings/usage-bar"

const MEGABYTE = 1024 * 1024
const GIGABYTE = 1024 * MEGABYTE

export default function Usage() {
  const [full, setFull] = useState(false)
  const flip = useCallback(() => setFull((was) => !was), [])
  const parts = useMemo<ReadonlyArray<UsagePart>>(() => [
    { key: "drafts", label: "Draft images", value: (full ? 210 : 42) * MEGABYTE, colour: "var(--color-chart-1)" },
    { key: "posts", label: "Your posts' images", value: (full ? 790 : 260) * MEGABYTE, colour: "var(--color-chart-2)" }
  ], [full])
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="xs" onClick={flip}>{full ? "Show some used" : "Show nearly full"}</Button>
        <span className="ms-auto inline-flex h-6 items-center rounded-full bg-pill px-2.5 text-[12px] font-medium text-fg-muted">
          Example data
        </span>
      </div>
      <SettingsSection title="Storage" description="Images tide keeps for you, privately.">
        <div className="py-4">
          <UsageBar parts={parts} limit={GIGABYTE} />
        </div>
      </SettingsSection>
    </div>
  )
}
