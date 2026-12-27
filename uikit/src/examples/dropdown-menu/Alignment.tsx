import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { CopyIcon, LockIcon, Share2Icon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const COPY = <CopyIcon aria-hidden="true" />
const SHARE = <Share2Icon aria-hidden="true" />
const LOCK = <LockIcon aria-hidden="true" />
const TRASH = <Trash2Icon aria-hidden="true" />

const runMixed = (value: string) => toast(`Chose "${value}"`)

export default function Alignment() {
  return (
    <DropdownMenu onAction={runMixed}>
      <DropdownMenuTrigger variant="secondary">Every row type</DropdownMenuTrigger>
      <DropdownMenuContent className="w-[260px]">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Website</DropdownMenuLabel>
          <DropdownMenuItem value="With an icon" icon={COPY} shortcut="mod+c">
            With an icon
          </DropdownMenuItem>
          <DropdownMenuItem value="Without an icon">Without an icon</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger icon={SHARE}>Submenu</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem value="Copy link" icon={COPY}>
                Copy link
              </DropdownMenuItem>
              <DropdownMenuItem value="Plain row">Plain row</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem value="notifications" defaultChecked>
          Checkbox, no icon
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem value="lock" icon={LOCK}>
          Checkbox with an icon
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup defaultValue="day">
          <DropdownMenuLabel>Email summary</DropdownMenuLabel>
          <DropdownMenuRadioItem value="day">Every morning</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="week">Once a week</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem value="Destructive" icon={TRASH} destructive>
          Destructive
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
