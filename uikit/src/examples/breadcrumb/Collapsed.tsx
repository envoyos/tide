import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@envoyos/tide-ui/breadcrumb"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { FolderIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const FOLDER = <FolderIcon aria-hidden="true" />

const HIDDEN_LEVELS = ["Acme Inc.", "Finance", "2026"] as const

const openLevel = (value: string) => toast(`Opened ${value}`)

export default function Collapsed() {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="#collapsed">Projects</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <DropdownMenu onAction={openLevel}>
            <DropdownMenuTrigger bare className="rounded-xs hover:bg-hover" aria-label="Show 3 hidden levels">
              <BreadcrumbEllipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {HIDDEN_LEVELS.map((level) => (
                <DropdownMenuItem key={level} value={level} icon={FOLDER}>
                  {level}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="#collapsed">Invoices</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>INV-1042</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
