import { type ComponentProps, useMemo } from "react"

import { cn } from "./lib/cn.ts"

export { SidebarMenuButton, type SidebarMenuButtonProps } from "./sidebar-menu/button.tsx"
export {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  type SidebarGroupProps
} from "./sidebar-menu/group.tsx"
export { SidebarMenuItem, type SidebarMenuItemProps } from "./sidebar-menu/item.tsx"
export {
  SidebarMenuSub,
  SidebarMenuSubButton,
  type SidebarMenuSubButtonProps,
  SidebarMenuSubItem
} from "./sidebar-menu/sub.tsx"

export function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      {...props}
      data-slot="sidebar-menu"
      className={cn("flex w-full min-w-0 flex-col gap-0.5", className)}
    />
  )
}

export type SidebarMenuActionProps = ComponentProps<"button"> & {
  /** Only show it while the row is hovered or focused. Touch screens always show it. */
  readonly showOnHover?: boolean
}

/** An icon button at the end of a row, like a "⋯" menu. Give it an `aria-label`. */
export function SidebarMenuAction({
  showOnHover = false,
  className,
  type = "button",
  ...props
}: SidebarMenuActionProps) {
  return (
    <button
      {...props}
      type={type}
      data-slot="sidebar-menu-action"
      className={cn(
        "absolute top-1 right-1 group-data-[mobile]/sidebar:top-2 grid size-7 place-items-center rounded-sm text-icon outline-none transition-[background-color,color,opacity,scale] duration-150",
        "hover:bg-hover hover:text-ink focus-ring active:scale-90 [&>svg]:size-4",
        "peer-data-[size=sm]/menu-button:top-0.5 peer-data-[size=lg]/menu-button:top-2.5 group-data-[collapsible=icon]/sidebar:hidden",
        showOnHover &&
          "pointer-fine:opacity-0 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 data-open:opacity-100",
        className
      )}
    />
  )
}

export type SidebarMenuBadgeProps = ComponentProps<"span"> & {
  /** `"count"` is quiet; `"accent"` draws the eye, for unread items. */
  readonly variant?: "count" | "accent"
}

export function SidebarMenuBadge({ variant = "count", className, ...props }: SidebarMenuBadgeProps) {
  return (
    <span
      {...props}
      data-slot="sidebar-menu-badge"
      className={cn(
        "pointer-events-none absolute top-2 group-data-[mobile]/sidebar:top-3 right-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[12px] font-medium tabular select-none",
        "peer-data-[size=sm]/menu-button:top-1.5 peer-data-[size=lg]/menu-button:top-3.5 group-has-[[data-slot=sidebar-menu-action]]/menu-item:right-9 group-data-[collapsible=icon]/sidebar:hidden",
        variant === "accent" ? "bg-accent-solid text-white" : "text-fg-subtle",
        className
      )}
    />
  )
}

/** A loading row: an icon square and a bar of varying width. */
export function SidebarMenuSkeleton({
  showIcon = true,
  width = "62%",
  className,
  ...props
}: ComponentProps<"div"> & { readonly showIcon?: boolean; readonly width?: string }) {
  const bar = useMemo(() => ({ width }), [width])
  return (
    <div
      {...props}
      aria-hidden="true"
      data-slot="sidebar-menu-skeleton"
      className={cn("flex h-9 items-center gap-3 px-3", className)}
    >
      {showIcon ? <span className="size-4 shrink-0 animate-pulse rounded-[5px] bg-field-2" /> : null}
      <span
        style={bar}
        className="h-3 animate-pulse rounded-full bg-field-2 group-data-[collapsible=icon]/sidebar:hidden"
      />
    </div>
  )
}
