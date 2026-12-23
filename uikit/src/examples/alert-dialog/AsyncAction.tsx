import { useCallback, useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@envoyos/tide-ui/alert-dialog"
import { Button } from "@envoyos/tide-ui/button"
import { toast } from "@envoyos/tide-ui/toast"
import { KeyRoundIcon } from "lucide-react"

interface ApiKey {
  readonly id: string
  readonly name: string
  readonly hint: string
  readonly used: string
}

const KEYS: ReadonlyArray<ApiKey> = [
  { id: "key_1", name: "Production", hint: "sk_live_…4f2a", used: "Used 2 minutes ago" },
  { id: "key_2", name: "Staging", hint: "sk_test_…91bc", used: "Used yesterday" },
  { id: "key_3", name: "CI", hint: "sk_test_…0d7e", used: "Never used" }
]

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function AsyncAction() {
  const [keys, setKeys] = useState(KEYS)
  const reset = useCallback(() => setKeys(KEYS), [])
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <ul className="overflow-hidden rounded-xl bg-bg shadow-hairline">
        {keys.map((key) => <ApiKeyRow key={key.id} apiKey={key} onRevoked={setKeys} />)}
        {keys.length === 0
          ? <li className="flex h-14 items-center justify-center text-fg-muted">No API keys</li>
          : null}
      </ul>
      {keys.length < KEYS.length ?
        (
          <Button variant="ghost" className="self-center" onClick={reset}>
            Reset
          </Button>
        ) :
        null}
    </div>
  )
}

function ApiKeyRow({
  apiKey,
  onRevoked
}: {
  readonly apiKey: ApiKey
  readonly onRevoked: (update: (keys: ReadonlyArray<ApiKey>) => ReadonlyArray<ApiKey>) => void
}) {
  const revoke = useCallback(async () => {
    await wait(1400)
    onRevoked((list) => list.filter((item) => item.id !== apiKey.id))
    toast.success(`${apiKey.name} key revoked`)
  }, [apiKey, onRevoked])
  return (
    <li className="flex h-14 items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-field text-icon-strong [&_svg]:size-4">
        <KeyRoundIcon aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">
          {apiKey.name} <span className="font-mono text-[13px] font-normal text-fg-muted">{apiKey.hint}</span>
        </span>
        <span className="truncate text-sm text-fg-muted">{apiKey.used}</span>
      </div>
      <AlertDialog>
        <AlertDialogTrigger variant="ghost" className="text-danger-fg">Revoke</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader icon={<KeyRoundIcon aria-hidden="true" />}>
            <AlertDialogTitle>Revoke the {apiKey.name} key?</AlertDialogTitle>
            <AlertDialogDescription>Apps that use it stop working right away.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction action={revoke}>Revoke</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
