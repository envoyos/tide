import { PasswordInput } from "@envoyos/tide-ui/password-input"

export default function Sizes() {
  return (
    <div className="flex w-full max-w-96 flex-col gap-4">
      <PasswordInput size="sm" placeholder="Passphrase" aria-label="Passphrase, small" />
      <PasswordInput size="lg" placeholder="Passphrase" aria-label="Passphrase, large" />
    </div>
  )
}
