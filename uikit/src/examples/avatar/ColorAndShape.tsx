import { Avatar } from "@envoyos/tide-ui/avatar"

export default function ColorAndShape() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-3">
        <Avatar name="Acme" color="#7c3aed" />
        <span className="font-mono text-[11px] text-fg-subtle">Acme, custom colour</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name="Theo Park" />
        <span className="font-mono text-[11px] text-fg-subtle">Theo Park, derived colour</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name="Northwind" shape="square" color="#0b7a52" />
        <span className="font-mono text-[11px] text-fg-subtle">square, for products</span>
      </div>
    </div>
  )
}
