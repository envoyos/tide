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
import { KeyRoundIcon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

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

// One AlertDialog serves every row, so it stays mounted when the revoked row leaves, closes with its animation and
// hands focus to the next row.
export default function AsyncAction() {
  const [keys, setKeys] = useState(KEYS)
  const [target, setTarget] = useState<ApiKey | null>(null)
  const reset = useCallback(() => setKeys(KEYS), [])
  const revoke = useCallback(async () => {
    if (target === null) return
    await wait(1400)
    setKeys((list) => list.filter((item) => item.id !== target.id))
    toast.success(`${target.name} key revoked`)
  }, [target])
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <AlertDialog>
        <ItemGroup>
          {keys.map((key) => (
            <Item
              key={key.id}
              media={
                <span className="grid size-8 place-items-center rounded-full bg-field text-icon-strong [&_svg]:size-4">
                  <KeyRoundIcon aria-hidden="true" />
                </span>
              }
              title={
                <>
                  {key.name} <span className="font-mono text-[13px] font-normal text-fg-muted">{key.hint}</span>
                </>
              }
              description={key.used}
              actions={
                <AlertDialogTrigger variant="ghost" className="text-danger-fg" onClick={() => setTarget(key)}>
                  Revoke
                </AlertDialogTrigger>
              }
            />
          ))}
          {keys.length === 0
            ? <div className="flex h-14 items-center justify-center text-fg-muted">No API keys</div>
            : null}
        </ItemGroup>
        <AlertDialogContent>
          <AlertDialogHeader icon={<KeyRoundIcon aria-hidden="true" />}>
            <AlertDialogTitle>Revoke the {target?.name} key?</AlertDialogTitle>
            <AlertDialogDescription>Apps that use it stop working right away.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction action={revoke}>Revoke</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
