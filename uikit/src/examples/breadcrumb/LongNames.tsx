import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@envoyos/tide-ui/breadcrumb"

export default function LongNames() {
  return (
    <Breadcrumb className="w-full max-w-[280px]">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="#long-names">Projects</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="#long-names">
            Quarterly planning and roadmap review for the whole company
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Notes from this week</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
