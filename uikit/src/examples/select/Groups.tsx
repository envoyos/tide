import {
  FileTextIcon,
  HardDriveIcon,
  ImageIcon,
  LinkIcon,
  PresentationIcon,
  SquareKanbanIcon,
  TableIcon,
  UploadIcon
} from "@envoyos/tide-ui/icons"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectSeparator,
  SelectTrigger
} from "@envoyos/tide-ui/select"

const CREATE = [
  { value: "document", label: "Document", Icon: FileTextIcon },
  { value: "spreadsheet", label: "Spreadsheet", Icon: TableIcon },
  { value: "presentation", label: "Presentation", Icon: PresentationIcon },
  { value: "image", label: "Image", Icon: ImageIcon },
  { value: "whiteboard", label: "Whiteboard", Icon: SquareKanbanIcon }
] as const

const IMPORT = [
  { value: "upload", label: "Upload a file", Icon: UploadIcon },
  { value: "link", label: "From a link", Icon: LinkIcon },
  { value: "drive", label: "Connect a drive", Icon: HardDriveIcon }
] as const

export default function Groups() {
  return (
    <Select placeholder="Choose an item type">
      <SelectTrigger aria-label="Item type" className="w-64" />
      <SelectContent>
        <SelectGroup>
          <SelectGroupLabel>Create</SelectGroupLabel>
          {CREATE.map(({ value, label, Icon }) => (
            <SelectItem
              key={value}
              value={value}
              label={label}
              icon={<Icon aria-hidden="true" className="size-5 text-fg-muted" />}
            >
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectGroupLabel>Import</SelectGroupLabel>
          {IMPORT.map(({ value, label, Icon }) => (
            <SelectItem
              key={value}
              value={value}
              label={label}
              icon={<Icon aria-hidden="true" className="size-5 text-fg-muted" />}
            >
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
