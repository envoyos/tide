import { type ReactNode, useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { ButtonGroup } from "@envoyos/tide-ui/button-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { ChevronDownIcon, CombineIcon, GitCommitVerticalIcon, GitMergeIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const MERGE_METHODS = {
  merge: {
    label: "Merge",
    Icon: GitMergeIcon,
    description: "Keeps every commit",
    done: "Merged 4 commits into main"
  },
  squash: {
    label: "Squash and merge",
    Icon: CombineIcon,
    description: "One commit on main",
    done: "Squashed 4 commits into one on main"
  },
  rebase: {
    label: "Rebase and merge",
    Icon: GitCommitVerticalIcon,
    description: "Linear history",
    done: "Rebased 4 commits onto main"
  }
} as const

type MergeMethod = keyof typeof MERGE_METHODS

const isMergeMethod = (value: string): value is MergeMethod => value in MERGE_METHODS

const MERGE_ORDER = ["merge", "squash", "rebase"] as const

// Built once, so each menu row gets a stable element rather than a new one every render.
const MERGE_ICONS: Readonly<Record<MergeMethod, ReactNode>> = {
  merge: <GitMergeIcon aria-hidden="true" />,
  squash: <CombineIcon aria-hidden="true" />,
  rebase: <GitCommitVerticalIcon aria-hidden="true" />
}

const slowly = () => new Promise<void>((resolve) => setTimeout(resolve, 1200))

export default function SplitButton() {
  const [method, setMethod] = useState<MergeMethod>("squash")
  const choose = useCallback((value: string | null) => {
    if (value !== null && isMergeMethod(value)) {
      setMethod(value)
    }
  }, [])
  const merge = useCallback(async () => {
    await slowly()
    toast.success("Pull request #482 merged", { description: MERGE_METHODS[method].done })
  }, [method])

  const { Icon, label } = MERGE_METHODS[method]
  return (
    <ButtonGroup aria-label="Merge pull request">
      <Button onClick={merge} pendingAnnouncement="Merging">
        <Icon aria-hidden="true" />
        {label}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger variant="primary" size="icon" aria-label="Choose how to merge">
          <ChevronDownIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[264px]">
          <DropdownMenuRadioGroup value={method} onValueChange={choose}>
            <DropdownMenuLabel>Merge method</DropdownMenuLabel>
            {MERGE_ORDER.map((value) => (
              <DropdownMenuRadioItem
                key={value}
                value={value}
                label={MERGE_METHODS[value].label}
                icon={MERGE_ICONS[value]}
                closeOnSelect
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  {MERGE_METHODS[value].label}
                  <span className="text-[13px] font-normal text-fg-muted">{MERGE_METHODS[value].description}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}
