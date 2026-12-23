import { type FormEvent, useCallback, useMemo, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { InputGroup, InputGroupInput, InputIcon } from "@envoyos/tide-ui/input"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"
import { CheckIcon, CopyIcon, LinkIcon, MailIcon, XIcon } from "lucide-react"
import { TextMorph } from "torph/react"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const INVITE_LINK = "https://app.example.com/join/8f2c41d0"

interface Invitee {
  readonly email: string
  readonly name: string
  readonly username?: string
  readonly role: string
}

const STARTING_TEAM: ReadonlyArray<Invitee> = [teamMember("rauchg"), teamMember("shadcn")].map((member) => ({
  email: member.email,
  name: member.name,
  username: member.username,
  role: member.username === "rauchg" ? "Owner" : "Member"
}))

function InviteeRow({ person, onRemove }: { readonly person: Invitee; readonly onRemove: (email: string) => void }) {
  const remove = useCallback(() => onRemove(person.email), [onRemove, person.email])
  const owner = person.role === "Owner"
  const face = useMemo(
    () => <Avatar name={person.name} {...(person.username ? { src: avatar(person.username) } : {})} />,
    [person.name, person.username]
  )
  const actions = useMemo(
    () => (
      <>
        <Badge tone={person.role === "Invited" ? "info" : "neutral"} size="sm">{person.role}</Badge>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${person.name}`}
          disabled={owner}
          onClick={remove}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </>
    ),
    [owner, person.name, person.role, remove]
  )
  return <Item size="sm" media={face} title={person.name} description={person.email} actions={actions} />
}

function InviteByEmail() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [people, setPeople] = useState<ReadonlyArray<Invitee>>(STARTING_TEAM)
  const change = useCallback((value: string) => {
    setEmail(value)
    setError(null)
  }, [])
  const invite = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const clean = email.trim().toLowerCase()
      if (!EMAIL.test(clean)) {
        setError("Enter an email like name@example.com")
        return
      }
      if (people.some((person) => person.email === clean)) {
        setError(`${clean} is already on the team`)
        return
      }
      setPeople((current) => [...current, { email: clean, name: clean.split("@")[0] ?? clean, role: "Invited" }])
      setEmail("")
      toast.success(`Invite sent to ${clean}`)
    },
    [email, people]
  )
  const remove = useCallback((target: string) => {
    setPeople((current) => current.filter((person) => person.email !== target))
  }, [])
  return (
    <form onSubmit={invite} noValidate className="flex w-full max-w-[440px] flex-col gap-4">
      <Field invalid={error !== null}>
        <FieldLabel>Invite teammates</FieldLabel>
        <InputGroup className="pe-1">
          <InputIcon>
            <MailIcon />
          </InputIcon>
          <InputGroupInput
            type="email"
            value={email}
            onValueChange={change}
            placeholder="name@example.com"
            autoComplete="off"
          />
          <Button type="submit" className="rounded-[10px]">
            Invite
          </Button>
        </InputGroup>
        {error === null ?
          <FieldDescription>They get an email with a link to join.</FieldDescription> :
          <FieldError>{error}</FieldError>}
      </Field>
      <ItemGroup>
        {people.map((person) => <InviteeRow key={person.email} person={person} onRemove={remove} />)}
      </ItemGroup>
    </form>
  )
}

function ShareLink() {
  const [copied, setCopied] = useState(false)
  const copy = useCallback(
    () =>
      navigator.clipboard.writeText(INVITE_LINK).then(
        () => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1600)
        },
        () => toast.error("Couldn't copy the link. Select it and copy it by hand.")
      ),
    []
  )
  return (
    <Field className="max-w-[440px]">
      <FieldLabel>Invite link</FieldLabel>
      <InputGroup className="pe-1">
        <InputIcon>
          <LinkIcon />
        </InputIcon>
        <InputGroupInput readOnly value={INVITE_LINK} className="text-fg-muted" />
        <Button variant="outline" className="rounded-[10px]" onClick={copy}>
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
        </Button>
      </InputGroup>
      <FieldDescription>Anyone with the link can join as a member until Friday.</FieldDescription>
    </Field>
  )
}

export default function WithButton() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-8">
      <InviteByEmail />
      <ShareLink />
    </div>
  )
}
