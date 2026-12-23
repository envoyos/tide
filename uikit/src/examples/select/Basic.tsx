import { Badge } from "@envoyos/tide-ui/badge"
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger } from "@envoyos/tide-ui/select"
import { FileTextIcon, ImageIcon, PresentationIcon, SquareKanbanIcon, TableIcon } from "lucide-react"

const ITEM_TYPES = [
  { value: "document", label: "Document", Icon: FileTextIcon },
  { value: "spreadsheet", label: "Spreadsheet", Icon: TableIcon },
  { value: "presentation", label: "Presentation", Icon: PresentationIcon },
  { value: "image", label: "Image", Icon: ImageIcon },
  { value: "whiteboard", label: "Whiteboard", Icon: SquareKanbanIcon, soon: true }
] as const

export default function Basic() {
  return (
    <div className="w-64">
      <Select defaultValue="document">
        <SelectLabel>Item type</SelectLabel>
        <SelectTrigger />
        <SelectContent>
          {ITEM_TYPES.map(({ value, label, Icon, ...type }) => (
            <SelectItem
              key={value}
              value={value}
              label={label}
              disabled={"soon" in type}
              icon={<Icon aria-hidden="true" className="size-5 text-fg-muted" />}
            >
              {label}
              {"soon" in type ?
                (
                  <Badge size="sm" className="ms-2 align-middle">
                    Soon
                  </Badge>
                ) :
                null}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
