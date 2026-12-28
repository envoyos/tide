import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { PlayIcon, TerminalIcon } from "@envoyos/tide-ui/icons"
import { Resizable, ResizableHandle, ResizablePanel } from "@envoyos/tide-ui/resizable"

const BUILD_LOG = [
  "Resolving 318 modules",
  "Compiling TypeScript",
  "Bundling 4 entry points",
  "Build finished in 42s, 0 warnings"
] as const

function Build() {
  const [runs, setRuns] = useState(1)
  const rebuild = useCallback(() => setRuns((value) => value + 1), [])
  return (
    <Resizable orientation="vertical">
      <ResizablePanel defaultSize={55}>
        <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
          <span className="font-medium">Website preview</span>
          <Button variant="secondary" onClick={rebuild}>
            <PlayIcon aria-hidden="true" />
            Rebuild
          </Button>
        </div>
      </ResizablePanel>
      <ResizableHandle aria-label="Resize preview" />
      <ResizablePanel minSize={20}>
        <div className="flex h-full flex-col gap-1 overflow-auto bg-bg-2 p-4 font-mono text-[13px] text-fg-muted">
          <span className="flex items-center gap-2 font-sans text-[13px] font-medium text-fg-subtle">
            <TerminalIcon aria-hidden="true" className="size-4" />
            Build {runs}
          </span>
          {BUILD_LOG.map((line) => <span key={`${runs}-${line}`}>{line}</span>)}
        </div>
      </ResizablePanel>
    </Resizable>
  )
}

export default function Vertical() {
  return (
    <div className="h-72 w-full max-w-[420px] overflow-hidden rounded-xl bg-bg shadow-hairline">
      <Build />
    </div>
  )
}
