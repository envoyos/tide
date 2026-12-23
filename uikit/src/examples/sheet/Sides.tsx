import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from "@envoyos/tide-ui/sheet"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { toast } from "@envoyos/tide-ui/toast"
import { FolderIcon } from "lucide-react"

type Side = "left" | "right" | "top" | "bottom"
type Size = "sm" | "md" | "lg"

interface Project {
  readonly name: string
  readonly description: string
}

const WEBSITE: Project = {
  name: "Website",
  description: "Marketing site, docs and the changelog, with a staging copy for every pull request."
}

const SIDES: ReadonlyArray<{ readonly side: Side; readonly size: Size; readonly label: string }> = [
  { side: "left", size: "md", label: "Left" },
  { side: "right", size: "md", label: "Right" },
  { side: "top", size: "md", label: "Top" },
  { side: "bottom", size: "md", label: "Bottom" }
]

export default function Sides() {
  const [project, setProject] = useState(WEBSITE)
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4">
      <div className="flex w-full items-start gap-3 rounded-xl bg-bg p-4 shadow-hairline">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-field text-icon-strong">
          <FolderIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{project.name}</span>
          <span className="line-clamp-2 text-sm text-fg-muted">{project.description}</span>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {SIDES.map((sheet) => (
          <EditProject
            key={`${sheet.side}-${sheet.size}`}
            side={sheet.side}
            size={sheet.size}
            label={sheet.label}
            project={project}
            onSave={setProject}
          />
        ))}
      </div>
    </div>
  )
}

function EditProject({
  side,
  size,
  label,
  project,
  onSave
}: {
  readonly side: Side
  readonly size: Size
  readonly label: string
  readonly project: Project
  readonly onSave: (project: Project) => void
}) {
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const sync = useCallback((open: boolean) => {
    if (open) {
      setName(project.name)
      setDescription(project.description)
    }
  }, [project])
  const save = useCallback(() => {
    onSave({ name: name.trim(), description: description.trim() })
    toast.success("Project saved", { description: `${name.trim()} is up to date.` })
  }, [description, name, onSave])
  return (
    <Sheet side={side} onOpenChange={sync}>
      <SheetTrigger variant="outline">{label}</SheetTrigger>
      <SheetContent size={size}>
        <SheetHeader>
          <SheetTitle>Edit project</SheetTitle>
          <SheetDescription>
            Rename it and change how it appears in the sidebar. Changes save when you press Save.
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="flex flex-col gap-5 pt-1">
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input value={name} onValueChange={setName} />
          </Field>
          <Field>
            <FieldLabel>Description</FieldLabel>
            <Textarea value={description} onValueChange={setDescription} maxLength={160} />
            <FieldDescription>{160 - description.length} characters left.</FieldDescription>
          </Field>
        </SheetBody>
        <SheetFooter>
          <SheetClose>Cancel</SheetClose>
          <SheetClose variant="primary" action={save} disabled={name.trim() === ""}>
            Save
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
