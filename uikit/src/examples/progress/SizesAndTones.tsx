import { Progress } from "@envoyos/tide-ui/progress"

export default function SizesAndTones() {
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <Progress value={40} size="sm" aria-label="Upload progress" />
      <Progress value={64} size="md" tone="ink" aria-label="Export progress" />
      <Progress value={82} size="lg" tone="valid" aria-label="Backup progress" />
      <Progress value={100} label="Upload complete" showValue />
      <Progress value={0} label="Not started" showValue />
    </div>
  )
}
