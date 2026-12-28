import { useState } from "react"

import { HeartIcon, StarIcon } from "@envoyos/tide-ui/icons"
import { Toggle, ToggleIcon } from "@envoyos/tide-ui/toggle"

import { PROJECTS } from "../../docs/samples/team.ts"

const STARRED = PROJECTS.slice(0, 3)

function LikeButton() {
  const [liked, setLiked] = useState(false)
  return (
    <Toggle variant="fill" tone="danger" pressed={liked} onPressedChange={setLiked}>
      <ToggleIcon>
        <HeartIcon />
      </ToggleIcon>
      <span className="sr-only">Like</span>
      <span className="tabular">{liked ? 25 : 24}</span>
    </Toggle>
  )
}

function StarredProjects() {
  return (
    <ul className="w-full max-w-[360px] overflow-hidden rounded-xl shadow-hairline">
      {STARRED.map((project, index) => (
        <li
          key={project.id}
          className="flex h-14 items-center gap-3 ps-4 pe-2 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">{project.name}</span>
            <span className="truncate text-[13px] text-fg-muted">{project.description}</span>
          </span>
          <Toggle
            variant="fill"
            tone="warning"
            size="sm"
            defaultPressed={index === 0}
            aria-label={`Star ${project.name}`}
          >
            <ToggleIcon>
              <StarIcon />
            </ToggleIcon>
          </Toggle>
        </li>
      ))}
    </ul>
  )
}

export default function Fill() {
  return (
    <>
      <LikeButton />
      <StarredProjects />
    </>
  )
}
