import { useCallback, useState } from "react"

import { AspectRatio } from "@envoyos/tide-ui/aspect-ratio"
import { Badge } from "@envoyos/tide-ui/badge"
import { ImageIcon, PauseIcon, PlayIcon } from "@envoyos/tide-ui/icons"

import { avatar } from "../../docs/samples/team.ts"

function Video() {
  const [playing, setPlaying] = useState(false)
  const toggle = useCallback(() => setPlaying((value) => !value), [])
  return (
    <AspectRatio ratio={16 / 9} className="rounded-xl">
      <div className="relative grid place-items-center rounded-xl bg-[linear-gradient(135deg,#1e1b4b,#0b5db3)] text-white">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play"}
          className="grid size-12 place-items-center rounded-full bg-white/20 backdrop-blur-md transition-[background-color,scale] hover:bg-white/30 active:scale-95 focus-ring"
        >
          {playing
            ? <PauseIcon aria-hidden="true" className="size-5" />
            : <PlayIcon aria-hidden="true" className="size-5" />}
        </button>
        <Badge tone="glass" size="sm" dot={playing ? "pulse" : false} className="absolute right-3 bottom-3">
          {playing ? "Playing" : "4:12"}
        </Badge>
      </div>
    </AspectRatio>
  )
}

export default function Ratios() {
  return (
    <div className="grid w-full grid-cols-1 items-end gap-6 sm:grid-cols-3">
      <div className="flex flex-col items-center gap-3">
        <AspectRatio ratio={1} className="rounded-xl">
          <img src={avatar("iris_chen")} alt="iris_chen" className="rounded-xl object-cover" />
        </AspectRatio>
        <span className="font-mono text-[11px] text-fg-subtle">1 / 1, avatar</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <AspectRatio ratio={4 / 3} className="rounded-xl">
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-accent-100 text-accent-700">
            <ImageIcon aria-hidden="true" className="size-5" />
            <span className="text-sm font-medium">launch-photo.jpg</span>
          </div>
        </AspectRatio>
        <span className="font-mono text-[11px] text-fg-subtle">4 / 3, photo</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Video />
        <span className="font-mono text-[11px] text-fg-subtle">16 / 9, video</span>
      </div>
    </div>
  )
}
