import { useCallback, useEffect, useRef, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { RefreshCwIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"

import { avatar } from "../../docs/samples/team.ts"

interface Profile {
  readonly name: string
  readonly email: string
  readonly username: string
  readonly projects: number
}

const SAMPLE: Profile = { name: "Sample Person", email: "sample@example.com", username: "sample", projects: 3 }
const REAL: Profile = { name: "Gabriel Stone", email: "gabriel@example.com", username: "gabe_stone", projects: 14 }

function PersonCard({ person }: { readonly person: Profile }) {
  return (
    <div className="flex w-full max-w-[340px] items-center gap-3 rounded-xl bg-bg p-4 shadow-card">
      <Avatar name={person.name} src={avatar(person.username)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-semibold">{person.name}</span>
        <span className="text-sm text-fg-muted">{person.email}</span>
      </div>
      <span className="text-sm text-fg-muted">{person.projects} projects</span>
    </div>
  )
}

const renderPerson = (person: Profile) => <PersonCard person={person} />

export default function Measured() {
  const [data, setData] = useState<Profile | null>(null)
  const timer = useRef(0)
  const load = useCallback(() => {
    setData(null)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setData(REAL), 1400)
  }, [])
  // The first load starts on mount, so the page opens on the skeleton.
  useEffect(() => {
    timer.current = window.setTimeout(() => setData(REAL), 1400)
    return () => window.clearTimeout(timer.current)
  }, [])
  return (
    <div className="flex flex-col items-center gap-5">
      <Skeleton data={data} sample={SAMPLE} label="Loading person">
        {renderPerson}
      </Skeleton>
      <Button variant="secondary" onClick={load} disabled={data === null}>
        <RefreshCwIcon aria-hidden="true" />
        Reload
      </Button>
    </div>
  )
}
