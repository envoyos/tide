import { type FormEvent, useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { CircleCheckIcon, GlobeIcon, PlusIcon } from "@envoyos/tide-ui/icons"
import { InputAddon, InputGroup, InputGroupInput, InputIcon } from "@envoyos/tide-ui/input"

/** Workspace addresses already in use, so claiming them again fails. */
const TAKEN = new Set(["acme", "globex", "initech", "umbrella", "hooli"])

const ADDRESS = /^[a-z\d-]{3,32}$/

// Stands in for the request that claims the address.
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function Validation() {
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<string | null>(null)
  const [slug, setSlug] = useState("")
  const [pending, setPending] = useState(false)
  const onSlug = useCallback((value: string) => {
    setSlug(value)
    setError(null)
    setCreated(null)
  }, [])
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const clean = slug.trim().toLowerCase()
      if (!clean) {
        setError("Choose an address first")
        return
      }
      if (!ADDRESS.test(clean)) {
        setError("Use 3 to 32 lowercase letters, numbers or hyphens")
        return
      }
      setPending(true)
      await wait(700)
      setPending(false)
      if (TAKEN.has(clean)) {
        setError(`${clean}.app.dev is already taken`)
        return
      }
      setCreated(`${clean}.app.dev`)
    },
    [slug]
  )
  return (
    <form onSubmit={submit} className="flex w-full max-w-96 flex-col gap-4" noValidate>
      <Field invalid={error !== null}>
        <FieldLabel>Workspace address</FieldLabel>
        <InputGroup>
          <InputIcon>
            <GlobeIcon />
          </InputIcon>
          <InputGroupInput value={slug} onValueChange={onSlug} placeholder="my-team" autoComplete="off" />
          <InputAddon>.app.dev</InputAddon>
        </InputGroup>
        {error ?
          <FieldError>{error}</FieldError> :
          created ?
          (
            <FieldDescription className="flex items-center gap-1.5 text-valid-fg">
              <CircleCheckIcon aria-hidden="true" className="size-4" />
              {created} is yours
            </FieldDescription>
          ) :
          <FieldDescription>Try acme to see it fail.</FieldDescription>}
      </Field>
      <Button type="submit" block loading={pending}>
        <PlusIcon aria-hidden="true" />
        Create workspace
      </Button>
    </form>
  )
}
