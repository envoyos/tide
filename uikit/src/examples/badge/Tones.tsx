import { Badge } from "@envoyos/tide-ui/badge"

const TONES = [
  { tone: "live", label: "Published", dot: "pulse" },
  { tone: "paused", label: "Expiring", dot: true },
  { tone: "accent", label: "New", dot: false },
  { tone: "danger", label: "Failed", dot: false },
  { tone: "info", label: "Syncing", dot: true },
  { tone: "neutral", label: "Archived", dot: false },
  { tone: "solid", label: "Pro", dot: false },
  { tone: "outline", label: "Beta", dot: false }
] as const

export default function Tones() {
  return (
    <>
      {TONES.map((item) => (
        <div key={item.tone} className="flex flex-col items-center gap-3">
          <div className="flex min-h-12 items-center justify-center">
            <Badge tone={item.tone} dot={item.dot}>
              {item.label}
            </Badge>
          </div>
          <span className="font-mono text-[11px] text-fg-subtle">{item.tone}</span>
        </div>
      ))}
    </>
  )
}
