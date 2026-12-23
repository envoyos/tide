import { Switch } from "@envoyos/tide-ui/switch"

const SPECIMENS = [
  { caption: "sm", size: "sm", checked: true, label: "Compact mode" },
  { caption: "md", size: "md", checked: true, label: "Email alerts" },
  { caption: "lg", size: "lg", checked: true, label: "Dark mode" },
  { caption: "sm off", size: "sm", checked: false, label: "Autoplay videos" },
  { caption: "md off", size: "md", checked: false, label: "Sound effects" },
  { caption: "lg off", size: "lg", checked: false, label: "Location sharing" },
  { caption: "disabled", size: "md", checked: false, label: "Beta features", disabled: true },
  { caption: "disabled on", size: "md", checked: true, label: "Two-step sign-in", disabled: true }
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
