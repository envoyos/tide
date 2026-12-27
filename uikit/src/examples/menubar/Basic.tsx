import { useCallback, useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@envoyos/tide-ui/alert-dialog"
import { Badge } from "@envoyos/tide-ui/badge"
import {
  BookOpenIcon,
  ClockIcon,
  ExternalLinkIcon,
  KeyboardIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon
} from "@envoyos/tide-ui/icons"
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger
} from "@envoyos/tide-ui/menubar"
import { toast } from "@envoyos/tide-ui/toast"

import { PROJECTS } from "../../docs/samples/team.ts"

const RECENT = PROJECTS.slice(0, 3)

const PLUS = <PlusIcon aria-hidden="true" />
const EXTERNAL = <ExternalLinkIcon aria-hidden="true" />
const PAUSE = <PauseIcon aria-hidden="true" />
const TRASH = <Trash2Icon aria-hidden="true" />
const CLOCK = <ClockIcon aria-hidden="true" />
const PLAY = <PlayIcon aria-hidden="true" />
const KEYBOARD = <KeyboardIcon aria-hidden="true" />
const BOOK = <BookOpenIcon aria-hidden="true" />

const slug = (name: string) => name.toLowerCase().replaceAll(/\s+/g, "-")

/** Resolves to whether the text landed, so the caller confirms only a real copy. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    toast.error("Couldn't copy", { description: "Select the text and copy it by hand." })
    return false
  }
}

const TASKS = [
  { title: "Draft the pricing page", stage: "Todo" },
  { title: "Fix the footer links", stage: "Doing" },
  { title: "Add the changelog feed", stage: "Doing" },
  { title: "Ship the new header", stage: "Done" },
  { title: "Compress hero images", stage: "Done" }
] as const

const STAGES = ["Todo", "Doing", "Done"] as const

type Layout = "list" | "board"

const isLayout = (value: string | null): value is Layout => value === "list" || value === "board"

export default function Basic() {
  const [project, setProject] = useState("Website")
  const [layout, setLayout] = useState<Layout>("list")
  const [completed, setCompleted] = useState(true)
  const [paused, setPaused] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const run = useCallback(async (value: string) => {
    const recent = RECENT.find((item) => item.id === value)
    if (recent) {
      setProject(recent.name)
      return
    }
    switch (value) {
      case "new":
        setProject("Untitled project")
        toast.success("Created Untitled project")
        return
      case "tab":
        toast(`Opened ${project} in a new tab`)
        return
      case "copy":
        if (await copyText(project)) toast.success(`Copied "${project}"`)
        return
      case "link": {
        const link = `app.example.com/p/${slug(project)}`
        if (await copyText(`https://${link}`)) toast.success("Link copied", { description: link })
        return
      }
      case "pause":
        setPaused(!paused)
        toast(paused ? `${project} resumed` : `${project} paused`)
        return
      case "delete":
        setConfirming(true)
        return
      case "shortcuts":
        toast("Opened keyboard shortcuts")
        return
      case "docs":
        toast("Opened the documentation")
    }
  }, [paused, project])
  const changeLayout = useCallback((value: string | null) => {
    if (isLayout(value)) {
      setLayout(value)
    }
  }, [])
  const remove = useCallback(() => {
    toast.success(`Deleted ${project}`)
    setProject("Website")
  }, [project])
  const tasks = TASKS.filter((task) => completed || task.stage !== "Done")

  return (
    <div className="flex w-full max-w-[520px] flex-col gap-3">
      <Menubar>
        <MenubarMenu onAction={run}>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent align="start">
            <MenubarItem value="new" icon={PLUS} shortcut="mod+n">
              New project
            </MenubarItem>
            <MenubarSub>
              <MenubarSubTrigger icon={CLOCK}>Open recent</MenubarSubTrigger>
              <MenubarSubContent>
                {RECENT.map((item) => (
                  <MenubarItem key={item.id} value={item.id}>
                    {item.name}
                  </MenubarItem>
                ))}
              </MenubarSubContent>
            </MenubarSub>
            <MenubarSeparator />
            <MenubarItem value="tab" icon={EXTERNAL}>
              Open in a new tab
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu onAction={run}>
          <MenubarTrigger>Edit</MenubarTrigger>
          <MenubarContent align="start">
            <MenubarItem value="copy" shortcut="mod+c">
              Copy
            </MenubarItem>
            <MenubarItem value="link" shortcut="mod+shift+c">
              Copy project link
            </MenubarItem>
            <MenubarItem shortcut="mod+v" disabled>
              Paste
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem value="pause" icon={paused ? PLAY : PAUSE}>
              {paused ? "Resume project" : "Pause project"}
            </MenubarItem>
            <MenubarItem value="delete" icon={TRASH} destructive>
              Delete project
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent align="start">
            <MenubarCheckboxItem value="completed" checked={completed} onCheckedChange={setCompleted}>
              Completed tasks
            </MenubarCheckboxItem>
            <MenubarSeparator />
            <MenubarRadioGroup value={layout} onValueChange={changeLayout}>
              <MenubarRadioItem value="list">List</MenubarRadioItem>
              <MenubarRadioItem value="board">Board</MenubarRadioItem>
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu onAction={run}>
          <MenubarTrigger>Help</MenubarTrigger>
          <MenubarContent align="start">
            <MenubarItem value="shortcuts" icon={KEYBOARD} shortcut="?">
              Keyboard shortcuts
            </MenubarItem>
            <MenubarItem value="docs" icon={BOOK}>
              Documentation
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>

      <div className="flex flex-col gap-3 rounded-xl bg-bg-2 p-4 shadow-hairline">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-semibold">{project}</span>
          <Badge size="sm" tone={paused ? "paused" : "live"}>
            {paused ? "Paused" : "Active"}
          </Badge>
          <span className="ms-auto text-[13px] text-fg-subtle tabular">{tasks.length} tasks</span>
        </div>
        {layout === "list" ?
          (
            <ul className="overflow-hidden rounded-lg bg-bg shadow-hairline">
              {tasks.map((task) => (
                <li
                  key={task.title}
                  className="flex h-10 items-center justify-between gap-3 px-3 text-sm [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
                >
                  <span className="truncate font-medium">{task.title}</span>
                  <span className="shrink-0 text-[13px] text-fg-subtle">{task.stage}</span>
                </li>
              ))}
            </ul>
          ) :
          (
            <div className="grid grid-cols-3 gap-2">
              {STAGES.filter((stage) => completed || stage !== "Done").map((stage) => (
                <div key={stage} className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-fg-subtle">{stage}</span>
                  {tasks.filter((task) => task.stage === stage).map((task) => (
                    <span key={task.title} className="rounded-md bg-bg p-2 text-[13px] font-medium shadow-hairline">
                      {task.title}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader icon={TRASH}>
            <AlertDialogTitle>Delete {project}?</AlertDialogTitle>
            <AlertDialogDescription>Its tasks and files are deleted for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction action={remove}>Delete</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
