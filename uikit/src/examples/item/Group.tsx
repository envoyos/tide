import { useCallback, useMemo, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import {
  CopyIcon,
  EllipsisIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UserMinusIcon
} from "@envoyos/tide-ui/icons"
import { Item, ItemGroup, ItemLink } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"
import { BRAND_COLORS } from "../../docs/samples/workspaces.ts"

const PEOPLE = TEAM.slice(0, 3)

const MEDIA = new Map(
  PEOPLE.map((
    person
  ) => [person.username, <Avatar key={person.username} name={person.name} src={avatar(person.username)} />])
)
const TITLES = new Map(
  PEOPLE.map((person) => [
    person.username,
    <ItemLink key={person.username} href="#group">
      {person.name}
    </ItemLink>
  ])
)

const LEGACY = <Avatar name="Legacy API" shape="square" color={BRAND_COLORS.green} />
const ACTIVE = (
  <Badge tone="live" dot="pulse">
    Active
  </Badge>
)
const ADMIN = (
  <Badge tone="accent">
    <ShieldCheckIcon aria-hidden="true" />
    Admin
  </Badge>
)

const COPY_ICON = <CopyIcon aria-hidden="true" />
const ADMIN_ICON = <ShieldIcon aria-hidden="true" />
const REMOVE_ICON = <UserMinusIcon aria-hidden="true" />

const copyEmail = async (email: string) => {
  try {
    await navigator.clipboard.writeText(email)
  } catch {
    toast.error("Couldn't copy", { description: "Select the email and copy it by hand." })
    return
  }
  toast.success("Email copied", { description: email })
}

function MemberItem({
  member,
  admin,
  onAdmin,
  onRemove
}: {
  readonly member: Member
  readonly admin: boolean
  readonly onAdmin: (username: string) => void
  readonly onRemove: (member: Member) => void
}) {
  const copy = useCallback(() => copyEmail(member.email), [member.email])
  const toggleAdmin = useCallback(() => onAdmin(member.username), [member.username, onAdmin])
  const remove = useCallback(() => onRemove(member), [member, onRemove])
  const actions = useMemo(() => (
    <>
      {admin ? ADMIN : null}
      <DropdownMenu>
        <DropdownMenuTrigger variant="ghost" size="icon" aria-label={`Actions for ${member.name}`}>
          <EllipsisIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem icon={COPY_ICON} onSelect={copy}>
            Copy email
          </DropdownMenuItem>
          <DropdownMenuItem icon={ADMIN_ICON} onSelect={toggleAdmin}>
            {admin ? "Remove admin" : "Make admin"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={REMOVE_ICON} destructive onSelect={remove}>
            Remove from team
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  ), [admin, copy, member.name, remove, toggleAdmin])
  return (
    <Item
      interactive
      media={MEDIA.get(member.username)}
      title={TITLES.get(member.username)}
      description={`${member.role}, ${member.email}`}
      actions={actions}
    />
  )
}

export default function Group() {
  const [people, setPeople] = useState<ReadonlyArray<Member>>(PEOPLE)
  const [admins, setAdmins] = useState<ReadonlySet<string>>(() => new Set(["iris_chen"]))
  const [restored, setRestored] = useState(false)
  const toggleAdmin = useCallback(
    (username: string) =>
      setAdmins((current) => {
        const next = new Set(current)
        if (!next.delete(username)) {
          next.add(username)
        }
        return next
      }),
    []
  )
  const remove = useCallback((member: Member) => {
    setPeople((current) => current.filter((person) => person.username !== member.username))
    toast(`Removed ${member.name}`, {
      action: {
        label: "Undo",
        // Put the member back in their original place, whatever else was removed meanwhile.
        onAction: () => setPeople((current) => PEOPLE.filter((person) => person === member || current.includes(person)))
      }
    })
  }, [])
  const restore = useCallback(() => {
    setRestored(true)
    toast.success("Legacy API restored")
  }, [])
  const restoreButton = useMemo(
    () => (
      <Button variant="secondary" onClick={restore}>
        <RotateCcwIcon aria-hidden="true" />
        Restore
      </Button>
    ),
    [restore]
  )
  return (
    <ItemGroup className="w-full max-w-[440px]">
      {people.map((person) => (
        <MemberItem
          key={person.username}
          member={person}
          admin={admins.has(person.username)}
          onAdmin={toggleAdmin}
          onRemove={remove}
        />
      ))}
      <Item
        media={LEGACY}
        title="Legacy API"
        description={restored ? "Restored just now" : "Archived on March 2"}
        actions={restored ? ACTIVE : restoreButton}
      />
    </ItemGroup>
  )
}
