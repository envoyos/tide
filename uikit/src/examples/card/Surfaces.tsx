import { Card, CardDescription, CardHeader, CardTitle } from "@envoyos/tide-ui/card"
import { HardDriveIcon } from "@envoyos/tide-ui/icons"

const VARIANTS = ["elevated", "outline", "flat", "field"] as const

export default function Surfaces() {
  return (
    <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-col items-center gap-3">
          <Card variant={variant} className="w-full">
            <CardHeader className="pb-5">
              <div className="flex items-center gap-2">
                <HardDriveIcon aria-hidden="true" className="size-4 text-icon" />
                <CardTitle>Storage</CardTitle>
              </div>
              <CardDescription>42 GB of 100 GB used</CardDescription>
            </CardHeader>
          </Card>
          <span className="font-mono text-[11px] text-fg-subtle">{variant}</span>
        </div>
      ))}
    </div>
  )
}
