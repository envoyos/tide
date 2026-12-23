import type { ReactNode } from "react"

import { Checkbox } from "@envoyos/tide-ui/checkbox"

function State({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex min-h-12 items-center justify-center">{children}</div>
      <span className="font-mono text-[11px] text-fg-subtle">{label}</span>
    </div>
  )
}

export default function States() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <State label="unchecked">
        <Checkbox aria-label="Unchecked" />
      </State>
      <State label="checked">
        <Checkbox defaultChecked aria-label="Checked" />
      </State>
      <State label="indeterminate">
        <Checkbox defaultChecked="indeterminate" aria-label="Indeterminate" />
      </State>
      <State label="disabled">
        <Checkbox disabled aria-label="Disabled" />
      </State>
      <State label="disabled on">
        <Checkbox disabled defaultChecked aria-label="Disabled and checked" />
      </State>
      <State label="invalid">
        <Checkbox aria-invalid aria-label="Invalid" />
      </State>
    </div>
  )
}
