/// <reference types="vite/client" />

/** A catalog example: the component, and the module's own code as `source`. `catalog-examples.ts` builds it. */
declare module "*.tsx?example" {
  import type { ComponentType } from "react"

  const example: { readonly Component: ComponentType; readonly source: string }
  export default example
}
