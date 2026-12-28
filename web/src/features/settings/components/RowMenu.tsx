/**
 * The menu on a settings row: rename, and remove when the row allows it.
 * @stability unstable
 * @since 0.0.1
 */
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { EllipsisIcon, PencilIcon, Trash2Icon } from "@envoyos/tide-ui/icons"

const PENCIL = <PencilIcon />
const TRASH = <Trash2Icon />

/**
 * A row's "⋯": rename it, or take it away (`remove`, said as the row means it: "Revoke", "Remove").
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function RowMenu({
  name,
  remove,
  onRename,
  onRemove
}: {
  /** What the row is, for the button's name: "Claude on the laptop". */
  readonly name: string
  readonly remove: string
  readonly onRename: () => void
  readonly onRemove: (() => void) | undefined
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="ghost" size="icon-sm" aria-label={`More for ${name}`} className="text-icon">
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[180px]">
        <DropdownMenuItem icon={PENCIL} onSelect={onRename}>Rename</DropdownMenuItem>
        {onRemove === undefined ?
          null :
          <DropdownMenuItem icon={TRASH} destructive onSelect={onRemove}>{remove}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
