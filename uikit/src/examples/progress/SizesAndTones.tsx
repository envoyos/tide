import { Progress } from "@envoyos/tide-ui/progress"

export default function SizesAndTones() {
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <Progress value={40} size="sm" aria-label="Small, accent" />
      <Progress value={64} size="md" tone="ink" aria-label="Medium, ink" />
      <Progress value={82} size="lg" tone="valid" aria-label="Large, valid" />
      <Progress value={100} label="Upload complete" showValue />
      <Progress value={0} label="Not started" showValue />
    </div>
  )
}
