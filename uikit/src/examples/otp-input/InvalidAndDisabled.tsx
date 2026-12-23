import { OTPInput } from "@envoyos/tide-ui/otp-input"

export default function InvalidAndDisabled() {
  return (
    <div className="flex flex-col items-center gap-6">
      <OTPInput aria-invalid defaultValue="482913" aria-label="Wrong code" />
      <OTPInput disabled aria-label="Disabled code" />
    </div>
  )
}
