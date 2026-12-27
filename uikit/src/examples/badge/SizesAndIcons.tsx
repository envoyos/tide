import { Badge } from "@envoyos/tide-ui/badge"
import { CheckIcon, SparklesIcon } from "@envoyos/tide-ui/icons"

export default function SizesAndIcons() {
  return (
    <>
      <Badge size="sm" tone="live" dot>
        Live
      </Badge>
      <Badge size="md" tone="live" dot>
        Live
      </Badge>
      <Badge size="lg" tone="live" dot="pulse">
        Live
      </Badge>
      <Badge size="lg" tone="accent">
        <SparklesIcon aria-hidden="true" />
        New
      </Badge>
      <Badge size="lg" tone="live">
        <CheckIcon aria-hidden="true" />
        Verified
      </Badge>
    </>
  )
}
