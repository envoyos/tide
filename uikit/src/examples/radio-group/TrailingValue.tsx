import { RadioCard, RadioGroup } from "@envoyos/tide-ui/radio-group"

export default function TrailingValue() {
  return (
    <RadioGroup defaultValue="daily" aria-label="Summary schedule" className="w-full max-w-96 gap-2">
      <RadioCard value="off" title="Off" trailing="Never" />
      <RadioCard value="daily" title="Daily" trailing="08:00" />
      <RadioCard
        value="twice"
        title="Twice a day"
        description="Morning and evening windows"
        trailing="08:00, 18:00"
      />
      <RadioCard
        value="custom"
        title="A custom schedule that follows each teammate across time zones"
        description="Long titles truncate; the description wraps onto as many lines as it needs to explain the choice."
        trailing="Custom"
      />
    </RadioGroup>
  )
}
