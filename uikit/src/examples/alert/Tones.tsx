import { useCallback, useMemo, useState } from "react"

import { Alert, type AlertProps } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { RotateCcwIcon, XIcon } from "@envoyos/tide-ui/icons"

interface Notice {
  readonly id: string
  readonly tone: NonNullable<AlertProps["tone"]>
  readonly title: string
  readonly body?: string
}

const NOTICES: ReadonlyArray<Notice> = [
  {
    id: "summaries",
    tone: "info",
    title: "Weekly summaries are off",
    body: "Mentions still arrive. You won't get a Monday email."
  },
  { id: "published", tone: "success", title: "Project published to the website" },
  { id: "trial", tone: "warning", title: "Your trial ends in 2 days" },
  {
    id: "payment",
    tone: "danger",
    title: "Payment failed",
    body: "Your card was declined. Update your payment method and try again."
  },
  { id: "roles", tone: "neutral", title: "Role changes apply the next time a member signs in" }
]

export default function Tones() {
  const [shown, setShown] = useState(NOTICES)
  const reset = useCallback(() => setShown(NOTICES), [])
  return (
    <div className="flex w-full max-w-[520px] flex-col gap-3">
      {shown.map((notice) => <DismissibleAlert key={notice.id} notice={notice} onDismiss={setShown} />)}
      {shown.length < NOTICES.length ?
        (
          <Button variant="ghost" className="self-center" onClick={reset}>
            <RotateCcwIcon aria-hidden="true" />
            Show all again
          </Button>
        ) :
        null}
    </div>
  )
}

function DismissibleAlert({
  notice,
  onDismiss
}: {
  readonly notice: Notice
  readonly onDismiss: (update: (list: ReadonlyArray<Notice>) => ReadonlyArray<Notice>) => void
}) {
  const dismiss = useCallback(
    () => onDismiss((list) => list.filter((item) => item.id !== notice.id)),
    [notice.id, onDismiss]
  )
  const close = useMemo(
    () => (
      <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={dismiss}>
        <XIcon aria-hidden="true" />
      </Button>
    ),
    [dismiss]
  )
  return (
    <Alert tone={notice.tone} title={notice.title} action={close}>
      {notice.body}
    </Alert>
  )
}
