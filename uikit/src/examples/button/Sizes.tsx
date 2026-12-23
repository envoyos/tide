import type { ReactNode } from "react"

import { Button } from "@envoyos/tide-ui/button"

const SIZES = ["xs", "sm", "md", "lg", "xl"] as const

const deploy = () => new Promise<void>((resolve) => setTimeout(resolve, 1800))

function Labeled({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex min-h-12 items-center justify-center">{children}</div>
      <span className="font-mono text-[11px] text-fg-subtle">{label}</span>
    </div>
  )
}

export default function Sizes() {
  return (
    <>
      {SIZES.map((size) => (
        <Labeled key={size} label={size}>
          <Button size={size} onClick={deploy} pendingAnnouncement="Deploying">
            Deploy
          </Button>
        </Labeled>
      ))}
      <Labeled label="xl, pill">
        <Button size="xl" shape="pill">
          Get started
        </Button>
      </Labeled>
    </>
  )
}
