import { Textarea } from "@envoyos/tide-ui/textarea"

export default function AutoResize() {
  return (
    <Textarea
      className="max-w-96"
      aria-label="Release notes"
      defaultValue={"Added dark mode to the settings page.\nFixed the sidebar flicker on first load.\nUpdated the billing copy."}
    />
  )
}
