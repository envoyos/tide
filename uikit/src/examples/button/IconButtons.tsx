import type { ReactNode } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { CopyIcon, MoreHorizontalIcon, PlusIcon, SettingsIcon } from "lucide-react"

const ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const

const copyId = () => navigator.clipboard.writeText("prj_1")

function Labeled({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex min-h-12 items-center justify-center">{children}</div>
      <span className="font-mono text-[11px] text-fg-subtle">{label}</span>
    </div>
  )
}

export default function IconButtons() {
  return (
    <>
      {ICON_SIZES.map((size) => (
        <Labeled key={size} label={size}>
          <Button size={size} variant="secondary" aria-label="Copy project id" onClick={copyId}>
            <CopyIcon aria-hidden="true" />
          </Button>
        </Labeled>
      ))}
      <Labeled label="ghost">
        <Button size="icon" variant="ghost" aria-label="Settings">
          <SettingsIcon aria-hidden="true" />
        </Button>
      </Labeled>
      <Labeled label="outline">
        <Button size="icon" variant="outline" aria-label="More">
          <MoreHorizontalIcon aria-hidden="true" />
        </Button>
      </Labeled>
      <Labeled label="pill">
        <Button size="icon" shape="pill" aria-label="Add a task">
          <PlusIcon aria-hidden="true" />
        </Button>
      </Labeled>
    </>
  )
}
