import { type ComponentProps, type MouseEvent, type ReactNode, use, useCallback } from "react"

import { CollapsiblePanel } from "@ui-sdk/react/collapsible"
import { mergeProps, renderElement, type RenderProp } from "@ui-sdk/react/primitive"

import { cn } from "../lib/cn.ts"
import { useSidebar } from "../lib/sidebar-state.ts"
import { ActivePill } from "./active-pill.tsx"
import { ItemContext } from "./item.tsx"
import { panel } from "./panel.ts"

const subList =
  "ms-[19.5px] flex min-w-0 flex-col gap-0.5 py-1 ps-2.5 shadow-[inset_1px_0_0_var(--color-border)] rtl:shadow-[inset_-1px_0_0_var(--color-border)] group-data-[collapsible=icon]/sidebar:hidden"

/** The nested list under an item. Inside a collapsible item it opens and closes with it. */
export function SidebarMenuSub({ className, ...props }: ComponentProps<"ul">) {
  const item = use(ItemContext)
  const list = <ul {...props} data-slot="sidebar-menu-sub" className={cn(subList, className)} />
  return item.collapsible ? <CollapsiblePanel className={panel}>{list}</CollapsiblePanel> : list
}

export function SidebarMenuSubItem({ className, ...props }: ComponentProps<"li">) {
  return <li {...props} data-slot="sidebar-menu-sub-item" className={cn("relative", className)} />
}

export type SidebarMenuSubButtonProps = Omit<ComponentProps<"a">, "children"> & {
  readonly children?: ReactNode
  /** Render your router's link, like `<Link to="/settings/billing" />`. */
  readonly render?: RenderProp
  readonly isActive?: boolean
  readonly size?: "sm" | "md"
}

/** A sub-item's link. Shares the active pill with the menu buttons, so it glides across levels. */
export function SidebarMenuSubButton({
  render,
  isActive = false,
  size = "md",
  className,
  children,
  onClick,
  ...props
}: SidebarMenuSubButtonProps) {
  const { isMobile, setOpenMobile, pillId } = useSidebar()
  const press = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event)
      if (isMobile && !event.defaultPrevented) setOpenMobile(false)
    },
    [isMobile, onClick, setOpenMobile]
  )
  const own = {
    "data-slot": "sidebar-menu-sub-button",
    "data-active": isActive ? "" : undefined,
    "aria-current": isActive ? "page" : undefined,
    onClick: press,
    className: cn(
      "relative isolate flex w-full min-w-0 items-center gap-2.5 rounded-[10px] px-2.5 font-medium whitespace-nowrap text-fg-muted outline-none select-none",
      "transition-[color,background-color] duration-150 ease-out hover:bg-hover hover:text-fg focus-ring active:bg-pressed",
      "data-active:text-accent-700 data-active:hover:bg-transparent dark:data-active:text-accent [&>span]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-icon data-active:[&>svg]:text-current",
      size === "sm"
        ? "h-7 text-[13px] group-data-[mobile]/sidebar:h-9"
        : "h-8 text-sm group-data-[mobile]/sidebar:h-10 group-data-[mobile]/sidebar:text-[15px]",
      className
    )
  }
  return renderElement(
    "a",
    {
      ...mergeProps(props, own),
      children: (
        <>
          {isActive ? <ActivePill pillId={pillId} /> : null}
          {children}
        </>
      )
    },
    render
  )
}
