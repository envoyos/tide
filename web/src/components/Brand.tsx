/**
 * The app's mark and lockup, following the installation's branding.
 * @stability unstable
 * @since 0.0.1
 */
import { DropMark, Lockup as TideLockup } from "@envoyos/tide-ui/tide/logo"
import type { ComponentProps } from "react"

import { appName, brand } from "../lib/session/identity.ts"

// The icon tide's release declares, which an installation without its own branding reports.
const RELEASE_ICON = "/tide-icon.svg"

/**
 * Shows the installation's own mark, with its dark variant when it has one, or tide's drop when it has none.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AppMark({ size = 20, className }: { size?: number; className?: string }) {
  const src = brand?.logo ?? brand?.icon ?? brand?.logoDark
  if (!src || src === RELEASE_ICON) return <DropMark size={size} className={className ?? ""} />

  return (
    <span className={className}>
      <img
        alt=""
        src={src}
        width={size}
        height={size}
        className={brand?.logoDark ? "rounded object-contain dark:hidden" : "rounded object-contain"}
      />
      {brand?.logoDark && (
        <img
          alt=""
          src={brand.logoDark}
          width={size}
          height={size}
          className="hidden rounded object-contain dark:block"
        />
      )}
    </span>
  )
}

/**
 * Shows tide's lockup, or the installation's mark beside its name when the installation brands the app.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Lockup(props: ComponentProps<typeof TideLockup>) {
  if (appName === "tide" && !brand?.logo && (!brand?.icon || brand.icon === RELEASE_ICON) && !brand?.logoDark) {
    return <TideLockup {...props} />
  }

  return (
    <span className={"inline-flex min-w-0 items-center gap-2 text-lg font-semibold " + (props.className ?? "")}>
      <AppMark size={24} className="shrink-0" />
      <span className={"truncate " + (props.wordmarkClassName ?? "")}>{appName}</span>
    </span>
  )
}
