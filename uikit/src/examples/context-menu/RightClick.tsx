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
import { Avatar } from "@envoyos/tide-ui/avatar"
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger
} from "@envoyos/tide-ui/context-menu"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { toast } from "@envoyos/tide-ui/toast"
import {
  BellIcon,
  BellOffIcon,
  CopyIcon,
  ExternalLinkIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  QrCodeIcon,
  Share2Icon,
  Trash2Icon
} from "lucide-react"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const PLUS = <PlusIcon aria-hidden="true" />
const COPY = <CopyIcon aria-hidden="true" />
const SHARE = <Share2Icon aria-hidden="true" />
const QR = <QrCodeIcon aria-hidden="true" />
const EXTERNAL = <ExternalLinkIcon aria-hidden="true" />
const PAUSE = <PauseIcon aria-hidden="true" />
const PLAY = <PlayIcon aria-hidden="true" />
const TRASH = <Trash2Icon aria-hidden="true" />

const MEMBERS = TEAM.slice(0, 4)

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

export default function RightClick() {
  const [notifications, setNotifications] = useState(true)
  const [paused, setPaused] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const run = useCallback(async (value: string) => {
    if (value === "task") {
      toast.success("Created a task in Website")
    }
    if (value === "copy") {
      if (await copyText("https://app.example.com/p/website")) {
        toast.success("Link copied", { description: "app.example.com/p/website" })
      }
    }
    if (value === "invite") {
      if (await copyText("https://app.example.com/join/7Hq2")) {
        toast.success("Invite link copied", { description: "It works for 7 days." })
      }
    }
    if (value === "qr") {
      toast("Showing the QR code for Website")
    }
    if (value === "open") {
      toast("Opened Website in a new tab")
    }
    if (value === "pause") {
      setPaused(!paused)
      toast(paused ? "Website resumed" : "Website paused")
    }
    if (value === "delete") {
      setConfirming(true)
    }
  }, [paused])
  const remove = useCallback(() => toast.success("Deleted Website"), [])

  return (
    <>
      <ContextMenu onAction={run}>
        <ContextMenuTrigger
          aria-label="Website, right-click for actions"
          className={cn(
            "flex h-[180px] w-[300px] flex-col justify-between rounded-[22px] p-[18px] text-white shadow-raised transition-colors",
            paused ? "bg-fg-muted" : "bg-accent-solid"
          )}
        >
          <span className="flex items-center justify-between">
            <span className="grid size-7 place-items-center rounded-full bg-white/20">
              {notifications ?
                <BellIcon aria-label="Notifications on" className="size-4" /> :
                <BellOffIcon aria-label="Notifications off" className="size-4" />}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[12px] font-semibold">
              {paused ? "Paused" : "Active"}
            </span>
          </span>
          <span className="flex items-end justify-between">
            <span className="font-display text-[26px] leading-none font-semibold tracking-[-0.02em]">
              Website
            </span>
            <span className="flex -space-x-1.5">
              {MEMBERS.map((member) => (
                <Avatar
                  key={member.username}
                  size="sm"
                  name={member.name}
                  src={avatar(member.username)}
                  className="ring-2 ring-white/30"
                />
              ))}
            </span>
          </span>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuGroup>
            <ContextMenuLabel>Website</ContextMenuLabel>
            <ContextMenuItem value="task" icon={PLUS} shortcut="mod+n">
              New task
            </ContextMenuItem>
            <ContextMenuItem value="copy" icon={COPY} shortcut="mod+c">
              Copy project link
            </ContextMenuItem>
            <ContextMenuSub>
              <ContextMenuSubTrigger icon={SHARE}>Share</ContextMenuSubTrigger>
              <ContextMenuSubContent>
                <ContextMenuItem value="invite" icon={COPY}>
                  Copy invite link
                </ContextMenuItem>
                <ContextMenuItem value="qr" icon={QR}>
                  QR code
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuItem value="open" icon={EXTERNAL}>
              Open in a new tab
            </ContextMenuItem>
          </ContextMenuGroup>
          <ContextMenuSeparator />
          <ContextMenuCheckboxItem
            value="notifications"
            checked={notifications}
            onCheckedChange={setNotifications}
          >
            Notifications
          </ContextMenuCheckboxItem>
          <ContextMenuItem value="pause" icon={paused ? PLAY : PAUSE}>
            {paused ? "Resume project" : "Pause project"}
          </ContextMenuItem>
          <ContextMenuItem value="delete" icon={TRASH} destructive>
            Delete project
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader icon={TRASH}>
            <AlertDialogTitle>Delete the Website project?</AlertDialogTitle>
            <AlertDialogDescription>Its tasks, files and history are deleted for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction action={remove}>Delete</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
