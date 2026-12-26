import { type ComponentProps, createContext, use, useCallback } from "react"

import { Collapsible as CollapsibleRoot, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { mergeProps } from "@ui-sdk/react/primitive"
import { ChevronRightIcon } from "lucide-react"

import { cn } from "../lib/cn.ts"
import { useOpenState, useSidebar } from "../lib/sidebar-state.ts"
import { panel } from "./panel.ts"

const GroupContext = createContext(false)

export type SidebarGroupProps = ComponentProps<"div"> & {
  /** The label becomes a button that shows and hides the group's content. */
  readonly collapsible?: boolean
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

/** A labelled section of the sidebar. In the rail, a collapsible group always shows its icons. */
export function SidebarGroup({
  collapsible = false,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  ...props
}: SidebarGroupProps) {
  const { collapsed } = useSidebar()
  const [expanded, setExpanded] = useOpenState(open, defaultOpen, onOpenChange)
  const classes = cn("relative flex min-w-0 flex-col pt-2", className)
  const renderGroup = useCallback(
    (part: Record<string, unknown>) => (
      <div {...mergeProps(part, props, { "data-slot": "sidebar-group", className: classes })} />
    ),
    [classes, props]
  )
  if (!collapsible) return <div {...props} data-slot="sidebar-group" className={classes} />
  return (
    <GroupContext value>
      <CollapsibleRoot open={collapsed || expanded} onOpenChange={setExpanded} render={renderGroup} />
    </GroupContext>
  )
}

const groupLabel = cn(
  "relative flex h-8 w-full shrink-0 items-center gap-2 rounded-[10px] px-3 text-left text-[11px] leading-none font-semibold tracking-[0.06em] whitespace-nowrap text-fg-subtle uppercase outline-none",
  "[&>span]:truncate [&>span]:transition-opacity [&>span]:duration-150 group-data-[collapsible=icon]/sidebar:[&>span]:opacity-0",
  // In the rail the words fade and a hairline keeps the sections apart.
  "after:absolute after:inset-x-3 after:top-1/2 after:h-px after:bg-hairline after:opacity-0 after:transition-opacity after:duration-150 group-data-[collapsible=icon]/sidebar:after:opacity-100"
)

/** Wrap the text in a `<span>` so it can fade out in the rail. */
export function SidebarGroupLabel({ className, children, ...props }: ComponentProps<"div">) {
  const collapsible = use(GroupContext)
  const { collapsed } = useSidebar()
  if (!collapsible) {
    return (
      <div {...props} data-slot="sidebar-group-label" className={cn(groupLabel, className)}>
        {children}
      </div>
    )
  }
  return (
    <CollapsibleTrigger
      disabled={collapsed}
      data-slot="sidebar-group-label"
      className={cn(
        groupLabel,
        "group/group-label transition-colors duration-150 hover:text-fg focus-ring disabled:pointer-events-none",
        className
      )}
    >
      {children}
      <ChevronRightIcon
        aria-hidden="true"
        strokeWidth={2.5}
        className="ms-auto size-3.5 shrink-0 transition-[rotate,opacity] duration-300 ease-snappy group-data-open/group-label:rotate-90 group-data-[collapsible=icon]/sidebar:opacity-0"
      />
    </CollapsibleTrigger>
  )
}

/** A small icon button at the end of a group's label, like "New project". Give it an `aria-label`. */
export function SidebarGroupAction({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      {...props}
      type={type}
      data-slot="sidebar-group-action"
      className={cn(
        "absolute top-3 right-1 grid size-6 place-items-center rounded-sm text-icon outline-none transition-[background-color,color,scale] duration-150 hover:bg-hover hover:text-ink focus-ring active:scale-90 group-data-[collapsible=icon]/sidebar:hidden [&>svg]:size-4",
        className
      )}
    />
  )
}

export function SidebarGroupContent({ className, children, ...props }: ComponentProps<"div">) {
  const collapsible = use(GroupContext)
  if (!collapsible) {
    return (
      <div {...props} data-slot="sidebar-group-content" className={cn("w-full", className)}>
        {children}
      </div>
    )
  }
  return (
    <CollapsiblePanel className={panel}>
      <div {...props} data-slot="sidebar-group-content" className={cn("w-full", className)}>
        {children}
      </div>
    </CollapsiblePanel>
  )
}
