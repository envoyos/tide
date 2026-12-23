import { createToaster as createCoreToaster, toast as coreToast, type Toaster } from "@ui-sdk/core/toast"
import type { ReactNode } from "react"

// The queue `@ui-sdk/react/toast` exports, taken from core so a screen that only adds toasts never downloads the region
// (`Toaster`, in `./toaster.tsx`). The queue stores content as given; the React package types it as nodes the same way.

/** Shows a toast from anywhere: `toast("Saved")`, `toast.success(...)`, `toast.promise(save(), { … })`. */
export const toast = coreToast as Toaster<ReactNode>

/** A second queue, for a region of its own: pass it to that `Toaster` as `toaster`. */
export const createToaster = <Content = ReactNode>(options?: Parameters<typeof createCoreToaster>[0]) =>
  createCoreToaster<Content>(options)
