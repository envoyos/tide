import { Input } from "@envoyos/tide-ui/input"

export default function Sizes() {
  return (
    <div className="flex w-full max-w-80 flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex min-h-12 items-center">
          <Input size="sm" placeholder="Search teammates" aria-label="Search teammates" />
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">sm, 36</span>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex min-h-12 items-center">
          <Input placeholder="iris_chen" aria-label="Username" />
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">md, 48</span>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex min-h-12 items-center">
          <Input size="lg" placeholder="Ask anything" aria-label="Question" />
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">lg, 56</span>
      </div>
    </div>
  )
}
