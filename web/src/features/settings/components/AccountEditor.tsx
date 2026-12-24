/**
 * The editor for an account's colour and role, saved as each changes.
 * @stability unstable
 * @since 0.0.1
 */
import type { Account, AccountRole } from "@envoyos/tide-domain/accounts/Account"
import { Field, FieldLabel } from "@envoyos/tide-ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@envoyos/tide-ui/select"
import * as Exit from "effect/Exit"
import * as Schema from "effect/Schema"
import { useCallback, useMemo, useRef } from "react"

import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { updateAccountAtom } from "../atoms/settings.ts"
import { useAutosave } from "../hooks/useAutosave.ts"
import { AccountForm, type AccountFormValues, changesOf, formOf, ROLES } from "../model/accountForm.ts"
import { ColourField } from "./ColourField.tsx"
import { SaveError } from "./SaveError.tsx"

const ROLE_LABEL = new Map(ROLES)

function RoleField({ value, onChange }: {
  readonly value: AccountRole
  readonly onChange: (role: AccountRole) => void
}) {
  const pick = useCallback((role: unknown) => onChange(role as AccountRole), [onChange])

  return (
    <Field>
      <FieldLabel>Role</FieldLabel>
      <Select value={value} onValueChange={pick}>
        <SelectTrigger aria-label="Role" className="w-[160px]">{ROLE_LABEL.get(value)}</SelectTrigger>
        <SelectContent>
          {ROLES.map(([role, label]) => <SelectItem key={role} value={role}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </Field>
  )
}

/**
 * Edits an account's colour and role, saving shortly after each change and showing a failed save with a retry. Only the
 * fields that changed are sent.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AccountEditor({ account }: { readonly account: Account }) {
  const update = useIsolatedWrite(updateAccountAtom)
  const defaults = useMemo(() => formOf(account), [account])
  const previous = useRef(account)

  const save = useCallback((values: AccountFormValues) => {
    if (!Schema.is(AccountForm)(values)) return Promise.resolve("Choose a valid role and color.")

    const changes = changesOf(previous.current, values)
    if (!Object.keys(changes).length) return Promise.resolve(null)

    return update({ id: account.id, changes }).then((exit) => {
      if (Exit.isFailure(exit)) return "Couldn’t save account settings."

      previous.current = exit.value
      return null
    })
  }, [account.id, update])

  const { value, change, flush, ...state } = useAutosave(defaults, save, 100)
  const color = useCallback((colour: string) => change({ ...value, colour }), [change, value])
  const role = useCallback((role: AccountRole) => change({ ...value, role }), [change, value])

  return (
    <div className="grid gap-4" onBlur={flush}>
      <ColourField name={`colour-${account.id}`} value={value.colour} onChange={color} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <RoleField value={value.role} onChange={role} />
        <SaveError {...state} />
      </div>
    </div>
  )
}
