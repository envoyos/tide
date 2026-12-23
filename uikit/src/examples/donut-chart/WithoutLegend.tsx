import { DonutChart, type DonutSegment } from "@envoyos/tide-ui/donut-chart"

const STORAGE: ReadonlyArray<DonutSegment> = [
  { key: "documents", label: "Documents", value: 2412, color: "accent" },
  { key: "images", label: "Images", value: 1530, color: "sky" },
  { key: "video", label: "Video", value: 988, color: "leaf" },
  { key: "other", label: "Other", value: 402, color: "sun" }
]

export default function WithoutLegend() {
  return (
    <DonutChart
      segments={STORAGE}
      legend={false}
      size={160}
      thickness={18}
      label="Storage used by file type"
      centerLabel="MB"
    />
  )
}
