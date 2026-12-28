import { useCallback, useState } from "react"

import { Avatar, AvatarGroup } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@envoyos/tide-ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { ArchiveIcon, CircleCheckIcon, ClockIcon, CopyIcon, EllipsisIcon, FolderIcon } from "@envoyos/tide-ui/icons"
import { Progress } from "@envoyos/tide-ui/progress"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM } from "../../docs/samples/team.ts"
import { BRAND_COLORS } from "../../docs/samples/workspaces.ts"

const MEMBERS = TEAM.slice(0, 6)
const TOTAL = 48

const WEBSITE_MARK = <Avatar name="Website" shape="square" color={BRAND_COLORS.violet} />
const RENAME_ICON = <FolderIcon aria-hidden="true" />
const COPY_ICON = <CopyIcon aria-hidden="true" />
const ARCHIVE_ICON = <ArchiveIcon aria-hidden="true" />

export default function Project() {
  const [archived, setArchived] = useState(false)
  const [done, setDone] = useState(34)
  const rename = useCallback(() => toast("Rename is a demo", { description: "Website keeps its name." }), [])
  const duplicate = useCallback(() => toast.success("Duplicated as Website copy"), [])
  const toggleArchive = useCallback(() => {
    setArchived(!archived)
    toast(archived ? "Website restored" : "Website archived")
  }, [archived])
  const complete = useCallback(() => setDone((value) => Math.min(value + 1, TOTAL)), [])
  return (
    <Card className="w-full max-w-[380px]">
      <CardHeader className="flex-row items-start gap-3">
        {WEBSITE_MARK}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <CardTitle>Website</CardTitle>
          <CardDescription>Marketing site and docs</CardDescription>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger variant="ghost" size="icon" aria-label="Website actions" className="-mt-1 -mr-2">
            <EllipsisIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem icon={RENAME_ICON} onSelect={rename}>
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem icon={COPY_ICON} onSelect={duplicate}>
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem icon={ARCHIVE_ICON} onSelect={toggleArchive}>
              {archived ? "Restore" : "Archive"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress value={done} max={TOTAL} label={`${done} of ${TOTAL} tasks`} showValue />
        <div className="flex items-center justify-between gap-3">
          <AvatarGroup max={4} size="sm">
            {MEMBERS.map((member) => (
              <Avatar key={member.username} name={member.name} src={avatar(member.username)} size="sm" />
            ))}
          </AvatarGroup>
          {archived ?
            <Badge tone="neutral">Archived</Badge> :
            (
              <span className="flex items-center gap-1.5 text-sm text-fg-muted">
                <ClockIcon aria-hidden="true" className="size-4 text-icon" />
                Due Dec 20
              </span>
            )}
        </div>
      </CardContent>
      <CardFooter className="border-t border-hairline pt-4">
        <Button variant="secondary" block onClick={complete} disabled={archived || done === TOTAL}>
          <CircleCheckIcon aria-hidden="true" />
          Complete a task
        </Button>
      </CardFooter>
    </Card>
  )
}
