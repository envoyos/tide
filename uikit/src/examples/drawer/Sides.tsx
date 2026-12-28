import { useCallback, useRef, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from "@envoyos/tide-ui/drawer"
import { ActivityIcon, CheckIcon, FolderIcon, RefreshCwIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, PROJECTS, TEAM } from "../../docs/samples/team.ts"

export default function Sides() {
  return (
    <>
      <ProjectSwitcher />
      <ActivityDrawer />
      <SyncDrawer />
    </>
  )
}

function ProjectSwitcher() {
  const [current, setCurrent] = useState(PROJECTS[0]?.name ?? "Website")
  return (
    <Drawer side="left" preventEdgeSwipe>
      <DrawerTrigger>
        <FolderIcon aria-hidden="true" />
        {current}
      </DrawerTrigger>
      <DrawerContent showClose>
        <DrawerHeader className="pt-6">
          <DrawerTitle>Projects</DrawerTitle>
          <DrawerDescription>Switch the project you're working in.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <ul className="flex flex-col gap-1">
            {PROJECTS.map((project) => (
              <li key={project.id}>
                <ProjectChoice
                  name={project.name}
                  description={project.description}
                  current={project.name === current}
                  onChoose={setCurrent}
                />
              </li>
            ))}
          </ul>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}

function ProjectChoice({
  name,
  description,
  current,
  onChoose
}: {
  readonly name: string
  readonly description: string
  readonly current: boolean
  readonly onChoose: (name: string) => void
}) {
  const choose = useCallback(() => onChoose(name), [name, onChoose])
  return (
    <DrawerClose
      variant="ghost"
      size="md"
      action={choose}
      aria-current={current || undefined}
      className="h-auto justify-start py-2.5 text-start"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{name}</span>
        <span className="truncate text-sm font-normal text-fg-muted">{description}</span>
      </span>
      {current ? <CheckIcon aria-hidden="true" className="text-accent" /> : null}
    </DrawerClose>
  )
}

const ACTIVITY = [
  { member: TEAM[2], action: "commented on Fix the pricing table", when: "4m" },
  { member: TEAM[4], action: "merged Add dark mode to docs", when: "1h" },
  { member: TEAM[6], action: "opened Update the changelog", when: "3h" },
  { member: TEAM[9], action: "closed Broken link on the home page", when: "Yesterday" },
  { member: TEAM[10], action: "deployed to production", when: "2d" }
]

function ActivityDrawer() {
  return (
    <Drawer side="right" preventEdgeSwipe>
      <DrawerTrigger>
        <ActivityIcon aria-hidden="true" />
        Activity
      </DrawerTrigger>
      <DrawerContent showClose>
        <DrawerHeader className="pt-6">
          <DrawerTitle>Activity</DrawerTitle>
          <DrawerDescription>The last 7 days in Website.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <ul className="flex flex-col gap-4">
            {ACTIVITY.map(({ member, action, when }) =>
              member ?
                (
                  <li key={member.username} className="flex items-start gap-3 text-[15px]">
                    <Avatar name={member.name} src={avatar(member.username)} size="sm" />
                    <p className="min-w-0 flex-1 text-pretty">
                      <span className="font-medium">{member.name}</span> {action}
                    </p>
                    <span className="shrink-0 text-sm text-fg-subtle">{when}</span>
                  </li>
                ) :
                null
            )}
          </ul>
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose>Close</DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

// The Drawer wraps both states, so it stays mounted when Resume swaps out its trigger, closes with its animation and
// hands focus to Pause sync. Pausing brings the trigger back, so it takes focus itself.
function SyncDrawer() {
  const [paused, setPaused] = useState(true)
  const pausedHere = useRef(false)
  const focusTrigger = useCallback((node: HTMLButtonElement | null) => {
    if (node !== null && pausedHere.current) node.focus()
  }, [])
  const resume = useCallback(() => {
    setPaused(false)
    toast.success("Sync resumed", { description: "12 queued changes are on their way." })
  }, [])
  const pause = useCallback(() => {
    pausedHere.current = true
    setPaused(true)
  }, [])
  return (
    <Drawer side="top">
      {paused ?
        (
          <DrawerTrigger ref={focusTrigger}>
            <RefreshCwIcon aria-hidden="true" />
            Sync paused
          </DrawerTrigger>
        ) :
        (
          <span className="inline-flex items-center gap-2">
            <Badge tone="live" dot="pulse">Syncing</Badge>
            <Button variant="ghost" onClick={pause}>
              Pause sync
            </Button>
          </span>
        )}
      <DrawerContent>
        <DrawerHeader className="pt-8 text-center">
          <DrawerTitle>Sync paused</DrawerTitle>
          <DrawerDescription>12 changes you already made stay in the queue.</DrawerDescription>
        </DrawerHeader>
        <DrawerFooter>
          <DrawerClose variant="primary" action={resume}>Resume sync</DrawerClose>
          <DrawerClose variant="ghost">Not now</DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
