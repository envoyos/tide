import { type ComponentProps, createContext, useCallback, useMemo } from "react"

import { Collapsible as CollapsibleRoot } from "@ui-sdk/react/collapsible"
import { mergeProps } from "@ui-sdk/react/primitive"

import { cn } from "../lib/cn.ts"
import { useOpenState, useSidebar } from "../lib/sidebar-state.ts"

interface ItemState {
  readonly collapsible: boolean
  readonly expand: () => void
}

/** What an item tells the button and the nested list inside it. */
export const ItemContext = createContext<ItemState>({ collapsible: false, expand: () => undefined })

export type SidebarMenuItemProps = ComponentProps<"li"> & {
  /** The item's button shows and hides its `SidebarMenuSub`, with a chevron. */
  readonly collapsible?: boolean
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

/**
 * One row of the menu. A collapsible item hides its sub-items in the rail; pressing it there
 * expands the sidebar with the item open.
 */
export function SidebarMenuItem({
  collapsible = false,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  ...props
}: SidebarMenuItemProps) {
  const { collapsed, setOpen } = useSidebar()
  const [expanded, setExpanded] = useOpenState(open, defaultOpen, onOpenChange)
  const expand = useCallback(() => setOpen(true), [setOpen])
  const change = useCallback(
    (next: boolean) => {
      if (collapsed) expand()
      setExpanded(next)
    },
    [collapsed, expand, setExpanded]
  )
  const state = useMemo(() => ({ collapsible, expand }), [collapsible, expand])
  const classes = cn("group/menu-item relative", className)
  const renderItem = useCallback(
    (part: Record<string, unknown>) => (
      <li {...mergeProps(part, props, { "data-slot": "sidebar-menu-item", className: classes })} />
    ),
    [classes, props]
  )

  if (!collapsible) return <li {...props} data-slot="sidebar-menu-item" className={classes} />
  return (
    <ItemContext value={state}>
      <CollapsibleRoot open={!collapsed && expanded} onOpenChange={change} render={renderItem} />
    </ItemContext>
  )
}
