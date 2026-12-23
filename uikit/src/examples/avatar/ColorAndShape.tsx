import { Avatar } from "@envoyos/tide-ui/avatar"

import { ACME, NORTHWIND } from "../../docs/samples/workspaces.ts"

export default function ColorAndShape() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-3">
        <Avatar name={ACME.name} color={ACME.color} />
        <span className="font-mono text-[11px] text-fg-subtle">{ACME.name}, custom colour</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name="Theo Park" />
        <span className="font-mono text-[11px] text-fg-subtle">Theo Park, derived colour</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={NORTHWIND.name} shape="square" color={NORTHWIND.color} />
        <span className="font-mono text-[11px] text-fg-subtle">square, for workspaces</span>
      </div>
    </div>
  )
}
