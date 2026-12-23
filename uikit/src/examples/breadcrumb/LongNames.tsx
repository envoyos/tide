import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@envoyos/tide-ui/breadcrumb"

const LONG_NAME = "Quarterly planning and roadmap review for the whole company"

export default function LongNames() {
  return (
    <Breadcrumb className="w-full max-w-[280px]">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="#long-names">Projects</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          {/* Crumbs truncate, so the title shows the whole name on hover. */}
          <BreadcrumbLink href="#long-names" title={LONG_NAME}>
            {LONG_NAME}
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
