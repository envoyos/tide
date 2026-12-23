import { Avatar } from "@envoyos/tide-ui/avatar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@envoyos/tide-ui/breadcrumb"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const LEE = teamMember("leah_moreno")

export default function CustomSeparator() {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="#custom-separator">Acme</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator>/</BreadcrumbSeparator>
        <BreadcrumbItem>
          <BreadcrumbLink href="#custom-separator">Team</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator>/</BreadcrumbSeparator>
        <BreadcrumbItem>
          {/* The name follows as text, so the avatar stays out of the accessibility tree. */}
          <span aria-hidden="true" className="inline-flex">
            <Avatar size="xs" name={LEE.name} src={avatar(LEE.username)} />
          </span>
          <BreadcrumbPage>{LEE.name}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
