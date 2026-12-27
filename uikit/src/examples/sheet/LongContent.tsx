import { type FormEvent, useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldError } from "@envoyos/tide-ui/field"
import { UserPlusIcon, UsersIcon } from "@envoyos/tide-ui/icons"
import { Input } from "@envoyos/tide-ui/input"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from "@envoyos/tide-ui/sheet"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM } from "../../docs/samples/team.ts"

interface Row {
  readonly name: string
  readonly username?: string
  readonly role: string
  readonly invited?: boolean
}

const MEMBERS: ReadonlyArray<Row> = TEAM.map((member) => ({
  name: member.name,
  username: member.username,
  role: member.role
}))

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function LongContent() {
  const [rows, setRows] = useState(MEMBERS)
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const typeEmail = useCallback((value: string) => {
    setEmail(value)
    setError(null)
  }, [])
  const invite = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const address = email.trim().toLowerCase()
      if (!EMAIL.test(address)) {
        setError("Enter an email address like name@company.com.")
        return
      }
      if (rows.some((row) => row.name === address)) {
        setError(`${address} is already invited.`)
        return
      }
      setRows((list) => [{ name: address, role: "Member", invited: true }, ...list])
      setEmail("")
      toast.success("Invite sent", { description: `${address} can join Acme Inc.` })
    },
    [email, rows]
  )
  return (
    <Sheet>
      <SheetTrigger variant="outline">
        <UsersIcon aria-hidden="true" />
        {rows.length} members
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Team members</SheetTitle>
          <SheetDescription>Everyone in Acme Inc.</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <ul className="flex flex-col">
            {rows.map((row) => (
              <li
                key={row.username ?? row.name}
                className="flex h-14 min-w-0 items-center gap-3 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
              >
                <Avatar name={row.name} {...(row.username ? { src: avatar(row.username) } : {})} size="sm" />
                <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                {row.invited ?
                  <Badge tone="info">Invited</Badge> :
                  <span className="shrink-0 text-sm text-fg-subtle">{row.role}</span>}
              </li>
            ))}
          </ul>
        </SheetBody>
        <SheetFooter>
          <form onSubmit={invite} noValidate className="w-full">
            <Field invalid={error !== null}>
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={email}
                  onValueChange={typeEmail}
                  placeholder="name@company.com"
                  aria-label="Email to invite"
                  className="min-w-0 flex-1"
                />
                <Button type="submit">
                  <UserPlusIcon aria-hidden="true" />
                  Invite
                </Button>
              </div>
              {error ? <FieldError>{error}</FieldError> : null}
            </Field>
          </form>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
