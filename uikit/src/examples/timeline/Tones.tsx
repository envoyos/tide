import { Timeline, TimelineConnector, TimelineItem, TimelineMarker, TimelineTitle } from "@envoyos/tide-ui/timeline"
import { CheckIcon, CircleAlertIcon, ClockIcon, MessageCircleIcon, PauseIcon } from "lucide-react"

const TONES = [
  { tone: "neutral", title: "Draft saved", Icon: ClockIcon },
  { tone: "accent", title: "Comment added", Icon: MessageCircleIcon },
  { tone: "valid", title: "Deploy succeeded", Icon: CheckIcon },
  { tone: "warning", title: "Sync paused", Icon: PauseIcon },
  { tone: "danger", title: "Payment failed: card declined", Icon: CircleAlertIcon }
] as const

export default function Tones() {
  return (
    <Timeline aria-label="Tones" className="w-full max-w-[360px]">
      {TONES.map(({ tone, title, Icon }) => (
        <TimelineItem key={tone}>
          <TimelineMarker tone={tone}>
            <Icon aria-hidden="true" strokeWidth={2.4} />
          </TimelineMarker>
          <TimelineConnector />
          <TimelineTitle>{title}</TimelineTitle>
        </TimelineItem>
      ))}
    </Timeline>
  )
}
