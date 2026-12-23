import { Progress } from "@envoyos/tide-ui/progress"

export default function Indeterminate() {
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <Progress value={null} label="Waiting for the server" />
      <Progress value={null} aria-label="Syncing" size="sm" tone="ink" />
    </div>
  )
}
