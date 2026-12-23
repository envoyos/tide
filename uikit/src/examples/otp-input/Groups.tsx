import { OTPInput } from "@envoyos/tide-ui/otp-input"

const FOUR = [4] as const
const PAIRS = [2, 2, 2] as const

export default function Groups() {
  return (
    <div className="flex flex-col items-center gap-6">
      <OTPInput groups={FOUR} aria-label="PIN" />
      <OTPInput groups={PAIRS} aria-label="Pairing code" />
    </div>
  )
}
