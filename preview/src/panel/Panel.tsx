/**
 * The god mode panel: a pill in the corner saying which world the tab previews, opening (or ⌘.) a drawer with a tab per
 * kind of control: the scenario, where to go, the world's state, and what goes wrong.
 * @stability unstable
 * @since 0.0.1
 */
import { Button } from "@envoyos/tide-ui/button"
import { SparklesIcon, XIcon } from "@envoyos/tide-ui/icons"
import { Kbd } from "@envoyos/tide-ui/kbd"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { useHotkey } from "@tanstack/react-hotkeys"
import { type ComponentType, useCallback, useState } from "react"

import { SCENARIOS } from "../world/cast.ts"
import { usePreview } from "./controls.tsx"
import { NetworkSection } from "./sections/NetworkSection.tsx"
import { type Page, PagesSection } from "./sections/PagesSection.tsx"
import { ScenarioSection } from "./sections/ScenarioSection.tsx"
import { WorldSection } from "./sections/WorldSection.tsx"

/**
 * `settings` are the app's settings pages, for the panel to link to.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PanelProps {
  readonly settings: ReadonlyArray<Page>
}

// In the order a review goes: who you are and where to look, then what the world holds, then what goes wrong.
const SECTIONS: ReadonlyArray<
  { readonly id: string; readonly label: string; readonly Section: ComponentType<PanelProps> }
> = [
  { id: "scenario", label: "Scenario", Section: ScenarioSection },
  { id: "pages", label: "Go to", Section: PagesSection },
  { id: "world", label: "World", Section: WorldSection },
  { id: "network", label: "Network", Section: NetworkSection }
]

const TAB_KEY = "tide:preview:tab"

/**
 * Shows the preview pill and its drawer. The drawer opens on the scenario tab when saved changes no longer play;
 * otherwise it starts closed on the last tab chosen this session. Escape closes it.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Panel({ settings }: PanelProps) {
  const store = usePreview()
  // Saved changes that no longer play open the drawer on the scenario, where it offers the reset.
  const [open, setOpen] = useState(store.dropped !== null)
  const [tab, setTab] = useState(() =>
    store.dropped !== null ? "scenario" : sessionStorage.getItem(TAB_KEY) ?? "scenario"
  )

  const scenario = SCENARIOS.find((candidate) => candidate.id === store.scenario)!
  const Section = (SECTIONS.find((section) => section.id === tab) ?? SECTIONS[0]!).Section
  const changes = store.actions.length

  const toggle = useCallback(() => setOpen((was) => !was), [])
  const close = useCallback(() => setOpen(false), [])
  const choose = useCallback((id: string | null) => {
    if (id === null) return

    setTab(id)
    sessionStorage.setItem(TAB_KEY, id)
  }, [])

  useHotkey("Mod+.", toggle, { meta: { name: "God mode" } })
  useHotkey("Escape", close, { enabled: open, meta: { name: "Close god mode" } })

  return (
    <div className="font-sans text-fg">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="tide-preview-drawer"
        onClick={toggle}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+60px)] right-3 z-[2147483000] inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink py-1.5 pr-3 pl-2 text-[12.5px] font-semibold text-on-ink shadow-popover transition-transform active:scale-[0.97] max-md:min-h-9 md:right-4 md:bottom-4"
      >
        <SparklesIcon className="size-4" aria-hidden />
        <span>
          Preview<span className="hidden md:inline">: {scenario.label}</span>
        </span>
        {changes === 0
          ? null
          : <span className="rounded-full bg-on-ink/15 px-1.5 max-md:hidden text-[11px] tabular-nums">{changes}</span>}
        <Kbd variant="dark" size="sm" className="max-md:hidden">⌘.</Kbd>
      </button>

      <aside
        id="tide-preview-drawer"
        aria-label="Preview controls"
        inert={!open}
        className={cn(
          "fixed inset-y-2 right-2 z-[2147483001] grid w-[min(380px,calc(100vw-16px))] grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden rounded-xl bg-popover shadow-overlay",
          "transition-[translate,opacity] duration-300 ease-snappy motion-reduce:transition-opacity",
          open ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-[calc(100%+24px)] opacity-0"
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="grid gap-0.5">
            <b className="text-[14px] font-semibold">God mode</b>
            <span className="text-[12.5px] text-fg-muted">
              Sample data, served in this tab. Nothing reaches a server.
            </span>
          </div>
          <Button variant="ghost" size="icon-sm" shape="pill" aria-label="Close" onClick={close}>
            <XIcon />
          </Button>
        </header>
        <div className="border-b border-border px-3 py-2">
          <SegmentedControl size="sm" block aria-label="Controls" value={tab} onValueChange={choose}>
            {SECTIONS.map((section) => (
              <SegmentedControlItem key={section.id} value={section.id} className="px-2 text-[12.5px]">
                {section.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <div className="overflow-y-auto overscroll-contain">
          <Section settings={settings} />
        </div>
      </aside>
    </div>
  )
}
