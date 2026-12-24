/**
 * The tab bar over the Suggestions list.
 * @stability unstable
 * @since 0.0.1
 */
import { Tabs, TabsList, TabsTab } from "@envoyos/tide-ui/tabs"
import { compactCount } from "@envoyos/tide-ui/tide/figure"
import { type ReactNode, useCallback, useRef } from "react"

import { useSelectedTabInView } from "../../../hooks/useSelectedTabInView.ts"
import { HOME_TABS, type HomeTab } from "../model/home.ts"

/**
 * Home's filters as X's timeline tabs across the column, each with how many it holds; on a phone they scroll sideways
 * from edge to edge, keeping the selected one in view.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function HomeTabs({
  actions,
  tab,
  counts,
  onTab
}: {
  readonly actions: ReactNode
  readonly tab: HomeTab
  readonly counts: Readonly<Record<HomeTab, number>> | undefined
  readonly onTab: (tab: HomeTab) => void
}) {
  const change = useCallback((value: unknown) => {
    const picked = HOME_TABS.find(([entry]) => entry === value)
    if (picked !== undefined) onTab(picked[0])
  }, [onTab])
  const list = useRef<HTMLDivElement>(null)
  useSelectedTabInView(list, tab)

  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-10 -mx-4 flex items-center bg-bg/95 px-2 shadow-[inset_0_-1px_0_var(--color-divider)] backdrop-blur-md">
      <Tabs className="min-w-0 flex-1" value={tab} onValueChange={change}>
        <TabsList
          ref={list}
          aria-label="Show"
          className="w-full shadow-none"
        >
          {HOME_TABS.map(([value, label]) => (
            <TabsTab className="h-13 grow" key={value} value={value}>
              {label}
              {counts === undefined || counts[value] === 0 ?
                null :
                <span className="min-w-[2ch] text-[13px] text-fg-muted tabular">{compactCount(counts[value])}</span>}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
      <div className="ms-1 flex shrink-0 items-center">{actions}</div>
    </div>
  )
}
