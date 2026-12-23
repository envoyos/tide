import { Avatar } from "@envoyos/tide-ui/avatar"

const NAMES = ["Priya Raman", "Tomas Ek", "Ada Lovelace", "Noor Haddad", "Jun Park", "Sofia Rossi", "Leo Berg"]

export default function FallbackColors() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {NAMES.map((name) => (
        <div key={name} className="flex flex-col items-center gap-3">
          <Avatar name={name} />
          <span className="font-mono text-[11px] text-fg-subtle">{name.split(" ")[0] ?? name}</span>
        </div>
      ))}
    </div>
  )
}
