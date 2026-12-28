import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxField,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger
} from "@envoyos/tide-ui/combobox"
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

const ICON = "size-5 text-fg-muted"

const CREATE = [
  { value: "document", label: "Document", icon: <FileTextIcon aria-hidden="true" className={ICON} /> },
  { value: "spreadsheet", label: "Spreadsheet", icon: <TableIcon aria-hidden="true" className={ICON} /> },
  { value: "presentation", label: "Presentation", icon: <PresentationIcon aria-hidden="true" className={ICON} /> },
  { value: "image", label: "Image", icon: <ImageIcon aria-hidden="true" className={ICON} /> },
  { value: "whiteboard", label: "Whiteboard", icon: <SquareKanbanIcon aria-hidden="true" className={ICON} /> }
]

const IMPORT = [
  { value: "upload", label: "Upload a file", icon: <UploadIcon aria-hidden="true" className={ICON} /> },
  { value: "link", label: "From a link", icon: <LinkIcon aria-hidden="true" className={ICON} /> },
  { value: "drive", label: "Connect a drive", icon: <HardDriveIcon aria-hidden="true" className={ICON} /> }
]

export default function Groups() {
  return (
    <div className="w-72">
      <Combobox>
        <ComboboxField>
          <ComboboxInput aria-label="Item type" placeholder="Item type" />
          <ComboboxTrigger />
        </ComboboxField>
        <ComboboxContent>
          <ComboboxEmpty>No item types match</ComboboxEmpty>
          <ComboboxList>
            <ComboboxGroup>
              <ComboboxGroupLabel>Create</ComboboxGroupLabel>
              {CREATE.map((format) => (
                <ComboboxItem key={format.value} value={format.value} label={format.label} icon={format.icon}>
                  {format.label}
                </ComboboxItem>
              ))}
            </ComboboxGroup>
            <ComboboxGroup>
              <ComboboxGroupLabel>Import</ComboboxGroupLabel>
              {IMPORT.map((format) => (
                <ComboboxItem key={format.value} value={format.value} label={format.label} icon={format.icon}>
                  {format.label}
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
