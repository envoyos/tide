import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"

export default function Disabled() {
  return (
    <Collapsible disabled>
      <CollapsibleTrigger>Advanced, locked by your workspace</CollapsibleTrigger>
      <CollapsiblePanel>Hidden.</CollapsiblePanel>
    </Collapsible>
  )
}
