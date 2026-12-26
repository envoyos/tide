import type { ReactNode } from "react"

/** A ui-sdk part's props with `className` narrowed to a string, so it merges through `cn`. */
export type WithClass<Props> = Omit<Props, "className"> & { readonly className?: string }

/** As `WithClass`, with plain children for wrappers that place them inside their own markup. */
export type WithNode<Props> = Omit<Props, "className" | "children"> & {
  readonly className?: string
  readonly children?: ReactNode
}
