import { Switch } from "@envoyos/tide-ui/switch"

const SPECIMENS = [
  { caption: "sm", size: "sm", checked: true, label: "Small" },
  { caption: "md", size: "md", checked: true, label: "Medium" },
  { caption: "lg", size: "lg", checked: true, label: "Large" },
  { caption: "sm off", size: "sm", checked: false, label: "Small, off" },
  { caption: "md off", size: "md", checked: false, label: "Medium, off" },
  { caption: "lg off", size: "lg", checked: false, label: "Large, off" },
  { caption: "disabled", size: "md", checked: false, label: "Disabled", disabled: true },
  { caption: "disabled on", size: "md", checked: true, label: "Disabled and on", disabled: true }
] as const

export default function Sizes() {
  return (
    <>
      {SPECIMENS.map((specimen) => (
        <div key={specimen.caption} className="flex flex-col items-center gap-3">
          <div className="flex min-h-12 items-center justify-center">
            <Switch
              size={specimen.size}
              defaultChecked={specimen.checked}
              disabled={"disabled" in specimen}
              aria-label={specimen.label}
            />
          </div>
          <span className="font-mono text-[11px] text-fg-subtle">{specimen.caption}</span>
        </div>
      ))}
    </>
  )
}
