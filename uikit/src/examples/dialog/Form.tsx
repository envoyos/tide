import { type FormEvent, useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@envoyos/tide-ui/dialog"
import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"
import { NativeSelect, NativeSelectOption } from "@envoyos/tide-ui/native-select"
import { toast } from "@envoyos/tide-ui/toast"
import { MailIcon, UserPlusIcon } from "lucide-react"

interface Invite {
  readonly email: string
  readonly role: string
}

const ROLES = ["Member", "Admin", "Viewer"] as const

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function Form() {
  const [open, setOpen] = useState(false)
  const [invites, setInvites] = useState<ReadonlyArray<Invite>>([{ email: "paco@example.com", role: "Member" }])
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<string>("Member")
  const [error, setError] = useState<string | null>(null)

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next)
    if (next) {
      setEmail("")
      setRole("Member")
      setError(null)
    }
  }, [])
  const typeEmail = useCallback((value: string) => {
    setEmail(value)
    setError(null)
  }, [])
  const pickRole = useCallback((event: FormEvent<HTMLSelectElement>) => setRole(event.currentTarget.value), [])
  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const address = email.trim().toLowerCase()
      if (!EMAIL.test(address)) {
        setError("Enter an email address like name@company.com.")
        return
      }
      if (invites.some((invite) => invite.email === address)) {
        setError(`${address} is already invited.`)
        return
      }
      setInvites((list) => [...list, { email: address, role }])
      setOpen(false)
      toast.success("Invite sent", { description: `${address} joins as ${role.toLowerCase()}.` })
    },
    [email, invites, role]
  )

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-4">
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger className="self-center">
          <UserPlusIcon aria-hidden="true" />
          Invite teammate
        </DialogTrigger>
        <DialogContent>
          <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
            <DialogHeader>
              <DialogTitle>Invite a teammate</DialogTitle>
              <DialogDescription>They get an email with a link to join Acme Inc.</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              <Field invalid={error !== null}>
                <FieldLabel>Email</FieldLabel>
                <Input
                  type="email"
                  value={email}
                  onValueChange={typeEmail}
                  placeholder="name@company.com"
                  autoComplete="off"
                />
                {error ? <FieldError>{error}</FieldError> : null}
              </Field>
              <Field>
                <FieldLabel>Role</FieldLabel>
                <NativeSelect value={role} onChange={pickRole}>
                  {ROLES.map((item) => <NativeSelectOption key={item} value={item}>{item}</NativeSelectOption>)}
                </NativeSelect>
                <FieldDescription>Admins can manage billing and members.</FieldDescription>
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose type="button">Cancel</DialogClose>
              <Button type="submit" size="lg" block>
                Send invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ul className="overflow-hidden rounded-xl bg-bg shadow-hairline">
        {invites.map((invite) => (
          <li
            key={invite.email}
            className="flex h-14 items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-field text-icon">
              <MailIcon aria-hidden="true" className="size-3.5" />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">{invite.email}</span>
            <Badge>{invite.role}</Badge>
          </li>
        ))}
      </ul>
    </div>
  )
}
