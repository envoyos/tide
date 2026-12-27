/**
 * Settings, Profile: the user's name and photo, and a link to their EnvoyOS account.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomSet } from "@effect/atom-react/Hooks"
import { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import { UserId } from "@envoyos/tide-domain/Ids"
import { User } from "@envoyos/tide-domain/users/User"
import { Button } from "@envoyos/tide-ui/button"
import { UserCogIcon } from "@envoyos/tide-ui/icons"
import { Input } from "@envoyos/tide-ui/input"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { type ChangeEvent, useCallback } from "react"

import { currentUserAtom } from "../../../atoms/session.ts"
import { accountUrl } from "../../../lib/api/origins.ts"
import { sessionReactivityKey } from "../../../lib/api/reactivity.ts"
import { appName } from "../../../lib/session/identity.ts"
import { renameMeAtom } from "../atoms/settings.ts"
import { Loaded } from "../components/Loaded.tsx"
import { ProfilePhoto } from "../components/ProfilePhoto.tsx"
import { typedName } from "../components/RenameDialog.tsx"
import { SaveError } from "../components/SaveError.tsx"
import { useAutosave } from "../hooks/useAutosave.ts"

const ACCOUNT = <UserCogIcon />

const SAMPLE = new SignedIn({
  user: new User({
    id: UserId.make("user_01jf8zq3m27ab8c4d5e6f7g8h1"),
    name: "Your name",
    createdAt: DateTime.makeUnsafe(0)
  }),
  scopes: [],
  via: "session"
})

/**
 * Shows who the user is in Tide: their photo and name, each saved as it changes, and a link to manage their EnvoyOS
 * account.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function ProfileScreen() {
  return <Loaded atom={currentUserAtom} sample={SAMPLE} what="your profile">{renderProfile}</Loaded>
}

function renderProfile(signedIn: SignedIn) {
  return <Profile name={signedIn.user.name} />
}

function Profile({ name }: { readonly name: string }) {
  return (
    <div className="grid gap-5">
      <SettingsSection title={`${appName} profile`}>
        <ProfilePhoto name={name} />
        <NameRow name={name} />
        <SettingsRow icon={ACCOUNT} title="EnvoyOS account">
          <Button variant="outline" size="sm" onClick={() => location.assign(accountUrl)}>Manage account</Button>
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}

const validName = Schema.decodeUnknownOption(typedName(50))

function NameRow({ name }: { readonly name: string }) {
  const rename = useAtomSet(renameMeAtom, { mode: "promiseExit" })

  const save = useCallback((value: string) => {
    const next = validName(value)
    if (Option.isNone(next)) return Promise.resolve("Enter a name.")

    return rename({ payload: { name: next.value }, reactivityKeys: [sessionReactivityKey] }).then((exit) =>
      Exit.isSuccess(exit) ? null : "Couldn’t save your name."
    )
  }, [rename])

  const { value, change, flush, ...state } = useAutosave(name, save)
  const edit = useCallback((event: ChangeEvent<HTMLInputElement>) => change(event.currentTarget.value), [change])

  return (
    <div className="grid gap-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="profile-name" className="font-semibold">Name</label>
        <SaveError {...state} />
      </div>
      <Input id="profile-name" value={value} onChange={edit} onBlur={flush} autoComplete="name" maxLength={50} />
    </div>
  )
}
