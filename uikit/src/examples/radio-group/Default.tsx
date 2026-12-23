import { Label } from "@envoyos/tide-ui/label"
import { Radio, RadioGroup } from "@envoyos/tide-ui/radio-group"

export default function Default() {
  return (
    <RadioGroup defaultValue="comfortable" aria-label="Density">
      <Label>
        <Radio value="comfortable" />
        Comfortable
      </Label>
      <Label>
        <Radio value="compact" />
        Compact
      </Label>
      <Label>
        <Radio value="spacious" disabled />
        Spacious
      </Label>
    </RadioGroup>
  )
}
